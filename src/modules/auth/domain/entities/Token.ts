type TConstructorInput = {
  id: string;
  user_id: string;
  session_id: string;
  is_banned: boolean;
  expires_at: Date;
};

/**
 * Um token emitido para uma sessão. A revogação é feita pelo repositório
 * (consume, banSession, banAll), de forma atômica no banco.
 */
export class Token {
  public readonly id: string;
  public readonly user_id: string;
  public readonly session_id: string;
  public readonly is_banned: boolean;
  public readonly expires_at: Date;

  constructor(input: TConstructorInput) {
    this.id = input.id;
    this.user_id = input.user_id;
    this.session_id = input.session_id;
    this.is_banned = input.is_banned;
    this.expires_at = input.expires_at;
  }

  public isRevoked(): boolean {
    return this.is_banned;
  }

  /** O usuário e a sessão do JWT têm que ser os do registro. */
  public belongsTo(userId: string, sessionId: string): boolean {
    return this.user_id === userId && this.session_id === sessionId;
  }
}
