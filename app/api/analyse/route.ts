import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import mammoth from 'mammoth';
import { normalizeCandidateNote } from '@/lib/normalizer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function extractText(file: File): Promise<{ text: string; isImage: boolean; imageDataUrl?: string }> {
  const buffer = Buffer.from(await file.arrayBuffer());
  const name = file.name.toLowerCase();
  const type = file.type || '';

  if (type.startsWith('image/') || /\.(png|jpg|jpeg|webp)$/i.test(name)) {
    const base64 = buffer.toString('base64');
    const mime = type || 'image/png';
    return { text: '', isImage: true, imageDataUrl: `data:${mime};base64,${base64}` };
  }

  if (name.endsWith('.docx')) {
    const result = await mammoth.extractRawText({ buffer });
    return { text: result.value || '', isImage: false };
  }

  if (name.endsWith('.pdf')) {
    const pdfParse = (await import('pdf-parse')).default;
    const result = await pdfParse(buffer);
    return { text: result.text || '', isImage: false };
  }

  return { text: buffer.toString('utf8'), isImage: false };
}

function stripJsonFence(content: string): string {
  let text = content.trim();
  if (text.startsWith('```')) {
    text = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
  }
  return text;
}

function buildPrompt({ documentText, jobDescription, language, filename }: { documentText: string; jobDescription: string; language: string; filename: string }) {
  const languageInstruction = language === 'Chinese'
    ? 'Write every user-facing string in Simplified Chinese.'
    : 'Write every user-facing string in clear professional English.';

  return `
You are Smart Resume Analysis Assistant, an AI agent that analyses resumes against target job requirements.
Return strict JSON only. No markdown. No explanation outside JSON.
${languageInstruction}

Schema and normalization rules:
- evidence_map.category must be one of: technical, soft, domain, tool. Use singular "tool", never "tools".
- all scores must be integers from 0 to 100, not decimals from 0 to 1.
- confidence may be 0 to 1.
- keep evidence grounded in the uploaded resume. Do not invent experience.

Uploaded file name: ${filename}

Resume/document text:
${documentText.slice(0, 30000)}

Target job requirements:
${jobDescription || 'No job description provided. Provide general career fit analysis and resume improvement suggestions.'}

Return JSON with exactly these top-level keys:
{
  "profile_summary": "string",
  "extracted_skills": ["string"],
  "evidence_map": [
    {"skill":"string", "category":"technical|soft|domain|tool", "evidence":"string", "source":"string", "confidence": 0.85}
  ],
  "capability_scores": [
    {"capability":"Technical execution", "score": 80, "reason":"string"}
  ],
  "career_fit_suggestions": ["string"],
  "missing_information": ["string"],
  "recommended_follow_up_questions": ["string"],
  "job_fit_analysis": {
    "target_role_summary": "string",
    "overall_match_score": 70,
    "matched_requirements": ["string"],
    "missing_requirements": ["string"],
    "transferable_strengths": ["string"],
    "risk_factors": ["string"],
    "hiring_recommendation": "string",
    "interview_questions": ["string"]
  },
  "resume_optimization": {
    "summary": "string",
    "priority_fixes": ["string"],
    "missing_keywords": ["string"],
    "rewritten_bullets": ["string"],
    "structure_suggestions": ["string"]
  }
}`;
}

export async function POST(req: NextRequest) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({ detail: 'OPENAI_API_KEY is missing in Vercel Environment Variables.' }, { status: 500 });
    }

    const form = await req.formData();
    const file = form.get('file');
    const jobDescription = String(form.get('job_description') || '');
    const language = String(form.get('language') || 'English');

    if (!(file instanceof File)) {
      return NextResponse.json({ detail: 'No file uploaded.' }, { status: 400 });
    }

    const parsed = await extractText(file);
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const prompt = buildPrompt({ documentText: parsed.text, jobDescription, language, filename: file.name });

    const content: any[] = [{ type: 'text', text: prompt }];
    if (parsed.isImage && parsed.imageDataUrl) {
      content.push({ type: 'image_url', image_url: { url: parsed.imageDataUrl } });
    }

    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      temperature: 0.15,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'You are a strict JSON resume analysis engine.' },
        { role: 'user', content }
      ]
    });

    const rawText = stripJsonFence(completion.choices[0]?.message?.content || '{}');
    let raw: any;
    try {
      raw = JSON.parse(rawText);
    } catch (err: any) {
      return NextResponse.json({ detail: `Model did not return valid JSON: ${err.message}` }, { status: 500 });
    }

    const result = normalizeCandidateNote(raw);
    return NextResponse.json({ result });
  } catch (err: any) {
    return NextResponse.json({ detail: err?.message || String(err) }, { status: 500 });
  }
}
