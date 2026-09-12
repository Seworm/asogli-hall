export function normalizeStudentId(studentId: string): string {
  return studentId.trim().toUpperCase();
}

export function getStudentAuthEmail(studentId: string): string {
  const normalized = normalizeStudentId(studentId);

  return `${normalized.toLowerCase()}@students.asogli.local`;
}