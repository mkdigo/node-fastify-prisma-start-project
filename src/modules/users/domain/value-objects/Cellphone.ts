import { ValidationError } from '#shared/domain/errors/AppError.js';

export class Cellphone {
  private regex = /^(\+55\s)?(\(\d{2}\)\s)(9\d{4}-\d{4})$/;

  constructor(readonly value: string) {
    if (!this.isValid(this.value))
      throw new ValidationError('Invalid cellphone.', {
        cellphone: ['Invalid format. (12) 91234-1324'],
      });
  }

  private isValid(value: string): boolean {
    if (typeof value !== 'string') return false;

    const cleanedValue = value.trim();

    if (cleanedValue.length > 19) return false;

    return this.regex.test(cleanedValue);
  }
}
