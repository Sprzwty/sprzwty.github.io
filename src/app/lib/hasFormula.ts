const CODE = /```[^]*?```|`[^`\n]*`/g;

/** Whether a text contains `$…$` or `$$…$$`. Prices such as "$5 or $10" are not formulas. */
export function hasFormula(markdown: string): boolean {
  const prose = markdown.replace(CODE, '');
  return /\$\$[^]+?\$\$/.test(prose) || /(^|[^\\$\w])\$[^\s$](?:[^$\n]*[^\s$\\])?\$(?![\d$])/m.test(prose);
}
