/** CPF with 11 digits and correct check digits. */
export function isValidCpf(cpf: string) {
  const numbers = cpf.replace(/\D/g, "");
  if (numbers.length !== 11 || /^(\d)\1{10}$/.test(numbers)) return false;

  const digit = (length: number) => {
    let sum = 0;
    for (let index = 0; index < length; index += 1) {
      sum += Number(numbers[index]) * (length + 1 - index);
    }
    const rest = 11 - (sum % 11);
    return rest >= 10 ? 0 : rest;
  };

  return digit(9) === Number(numbers[9]) && digit(10) === Number(numbers[10]);
}

const CNPJ_WEIGHTS = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/**
 * CNPJ without punctuation, numeric or alphanumeric (Receita Federal, 2026):
 * 12 characters [0-9A-Z] and 2 check digits. Each character is worth its
 * ASCII code minus 48, which gives the classic calculation for numbers.
 */
export function isValidCnpj(cnpj: string) {
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj)) {
    return false;
  }

  const digit = (length: number) => {
    const weights = CNPJ_WEIGHTS.slice(CNPJ_WEIGHTS.length - length);
    let sum = 0;
    for (let index = 0; index < length; index += 1) {
      sum += (cnpj.charCodeAt(index) - 48) * weights[index];
    }
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };

  return digit(12) === Number(cnpj[12]) && digit(13) === Number(cnpj[13]);
}
