import { ValidationError } from '#shared/domain/errors/AppError.js';

export class Zipcode {
  private static readonly FORMAT = /^\d{5}-\d{3}$/;

  constructor(readonly value: string) {
    if (!this.isValid(this.value))
      throw new ValidationError('Invalid zipcode.', {
        zipcode: ['invalid format. 99999-999'],
      });
  }

  private isValid(zipcode: string): boolean {
    if (typeof zipcode !== 'string') return false;

    const cleanedValue = zipcode.trim();

    if (cleanedValue.length > 9) return false;

    return Zipcode.FORMAT.test(cleanedValue);
  }
}
