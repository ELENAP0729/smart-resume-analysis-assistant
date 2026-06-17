export type AnyObj = Record<string, any>;

export function normalizeScore(value: any): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'string') {
    let v = value.trim().toLowerCase().replace('%', '').replace('score:', '').trim();
    if (v.includes('/')) v = v.split('/')[0].trim();
    const n = Number(v);
    if (Number.isNaN(n)) return 0;
    value = n;
  }
  if (typeof value === 'number') {
    const n = value >= 0 && value <= 1 ? Math.round(value * 100) : Math.round(value);
    return Math.max(0, Math.min(100, n));
  }
  return 0;
}

export function normalizeCategory(value: any): 'technical' | 'soft' | 'domain' | 'tool' {
  if (!value) return 'technical';
  const raw = String(value).trim().toLowerCase().replace(/-/g, '_');
  const map: Record<string, 'technical' | 'soft' | 'domain' | 'tool'> = {
    tech: 'technical', technical_skill: 'technical', technical_skills: 'technical',
    'technical skills': 'technical', programming: 'technical', engineering: 'technical',
    hard_skill: 'technical', hard_skills: 'technical', 'hard skills': 'technical',
    soft_skill: 'soft', soft_skills: 'soft', 'soft skills': 'soft', communication: 'soft', leadership: 'soft',
    domain_skill: 'domain', domain_skills: 'domain', 'domain skills': 'domain', industry: 'domain', business: 'domain',
    tools: 'tool', tooling: 'tool', software: 'tool', platform: 'tool', platforms: 'tool',
    framework: 'tool', frameworks: 'tool', library: 'tool', libraries: 'tool'
  };
  const v = map[raw] || raw;
  if (v === 'technical' || v === 'soft' || v === 'domain' || v === 'tool') return v;
  return 'technical';
}

export function ensureStringList(value: any): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(x => x !== null && x !== undefined).map(String);
  if (typeof value === 'string') {
    if (!value.trim()) return [];
    return value.split(/[;,]/).map(x => x.trim()).filter(Boolean);
  }
  return [String(value)];
}

export function normalizeCandidateNote(raw: AnyObj): AnyObj {
  const note = raw || {};
  const evidence = Array.isArray(note.evidence_map) ? note.evidence_map : [];
  const caps = Array.isArray(note.capability_scores) ? note.capability_scores : [];
  const job = note.job_fit_analysis || {};
  const opt = note.resume_optimization || {};

  return {
    profile_summary: String(note.profile_summary || ''),
    extracted_skills: ensureStringList(note.extracted_skills),
    evidence_map: evidence.map((x: AnyObj) => ({
      skill: String(x?.skill || ''),
      category: normalizeCategory(x?.category),
      evidence: String(x?.evidence || ''),
      source: String(x?.source || 'Uploaded document'),
      confidence: normalizeScore(x?.confidence) / 100
    })),
    capability_scores: caps.map((x: AnyObj) => ({
      capability: String(x?.capability || ''),
      score: normalizeScore(x?.score),
      reason: String(x?.reason || '')
    })),
    career_fit_suggestions: ensureStringList(note.career_fit_suggestions),
    missing_information: ensureStringList(note.missing_information),
    recommended_follow_up_questions: ensureStringList(note.recommended_follow_up_questions),
    job_fit_analysis: {
      target_role_summary: String(job.target_role_summary || ''),
      overall_match_score: normalizeScore(job.overall_match_score),
      matched_requirements: ensureStringList(job.matched_requirements),
      missing_requirements: ensureStringList(job.missing_requirements),
      transferable_strengths: ensureStringList(job.transferable_strengths),
      risk_factors: ensureStringList(job.risk_factors),
      hiring_recommendation: String(job.hiring_recommendation || ''),
      interview_questions: ensureStringList(job.interview_questions)
    },
    resume_optimization: {
      summary: String(opt.summary || ''),
      priority_fixes: ensureStringList(opt.priority_fixes),
      missing_keywords: ensureStringList(opt.missing_keywords),
      rewritten_bullets: ensureStringList(opt.rewritten_bullets),
      structure_suggestions: ensureStringList(opt.structure_suggestions)
    }
  };
}
