import { isServiceId, SERVICE_BY_ID } from "./catalog";

export const DIAGNOSTIC_FIRST_HREF = "/customer/book?service=diagnostics&diagnosticFirst=1";
export const DIAGNOSTIC_FIRST_LABEL = "Not sure what's wrong? Schedule diagnostic first";
export const DIAGNOSTIC_FIRST_TEXT = "We diagnose first so we replace the right part. Repair is quoted after diagnosis.";

export type DiagnosticFirst = {
  originalService: string | null;
  originalProblem: string;
  prefix: string;
  generated: string;
};

export function startDiagnosticFirst(originalService: string | null, originalProblem: string, defaultText = ""): DiagnosticFirst {
  const id = originalService && isServiceId(originalService) ? originalService : null;
  const specific = id !== null && id !== "diagnostics" && id !== "other";
  const prefix = specific
    ? `Diagnostic first. Customer thinks: ${SERVICE_BY_ID[id].label.toLowerCase()}.`
    : "Diagnostic first. Customer is not sure what's wrong.";
  const text = originalProblem.trim();
  const generic = !text || text === defaultText || (id !== null && text === SERVICE_BY_ID[id].blurb);
  return { originalService, originalProblem, prefix, generated: generic ? prefix : `${prefix}\n${text}` };
}

export function diagnosticSubmission(state: DiagnosticFirst | null | undefined, problem: string): string {
  if (!state || problem.includes(state.prefix)) return problem;
  return `${state.prefix}\n${problem.trim()}`.trim();
}

export function leaveDiagnosticFirst(state: DiagnosticFirst, problem: string, nextService: string): string {
  if (problem === state.generated) {
    if (state.originalService !== null) return state.originalProblem;
    if (state.generated !== state.prefix) return state.originalProblem;
    return isServiceId(nextService) ? SERVICE_BY_ID[nextService].blurb : "";
  }
  if (problem.startsWith(state.prefix)) return problem.slice(state.prefix.length).trim();
  return problem;
}
