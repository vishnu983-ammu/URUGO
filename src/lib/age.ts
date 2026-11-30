export function ageFromDob(dob: string, now = new Date()) {
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return 0;
  let age = now.getFullYear() - birth.getFullYear();
  const month = now.getMonth() - birth.getMonth();
  if (month < 0 || (month === 0 && now.getDate() < birth.getDate())) age -= 1;
  return age;
}

export function matchesAge(dob: string, ageMin?: number, ageMax?: number) {
  const age = ageFromDob(dob);
  if (ageMin != null && age < ageMin) return false;
  if (ageMax != null && age > ageMax) return false;
  return true;
}
