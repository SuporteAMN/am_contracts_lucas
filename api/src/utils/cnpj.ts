export function normalizeCnpj(value: string) {
  return value.replace(/\D/g, "");
}

export function isValidCnpj(value: string) {
  const cnpj = normalizeCnpj(value);

  if (cnpj.length !== 14) {
    return false;
  }

  if (/^(\d)\1{13}$/.test(cnpj)) {
    return false;
  }

  const digits = cnpj.split("").map(Number);

  const calculateDigit = (base: number[]) => {
    let factor = base.length - 7;
    const total = base.reduce((sum, digit) => {
      const result = sum + digit * factor;
      factor = factor === 2 ? 9 : factor - 1;
      return result;
    }, 0);

    const remainder = total % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };

  const firstDigit = calculateDigit(digits.slice(0, 12));
  const secondDigit = calculateDigit(digits.slice(0, 13));

  return firstDigit === digits[12] && secondDigit === digits[13];
}
