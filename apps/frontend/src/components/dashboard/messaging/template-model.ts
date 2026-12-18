export type Template = { name: string; language: string; body: string; parameterCount: number; category?: string; status?: "APPROVED" };
export function templateKey(t: Template) { return JSON.stringify([t.name, t.language]); }
export function filterTemplates(templates: Template[], search: string, language: string) {
  const term = search.trim().toLowerCase();
  return templates.filter(t => (!language || t.language === language) && `${t.name} ${t.body} ${t.category ?? ""}`.toLowerCase().includes(term));
}
export function renderTemplate(template: Template, values: string[]) {
  return template.body.replace(/\{\{(\d+)\}\}/g, (match, n) => values[Number(n)-1]?.trim() || match);
}
export function variablesComplete(template: Template, values: string[]) {
  return values.length === template.parameterCount && values.every(v => !!v.trim() && v.length <= 1024);
}
