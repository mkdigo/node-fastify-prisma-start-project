export type UserAuthenticationOutputDTO = {
  token: {
    id: string;
    content: string;
  };
  refreshToken: {
    id: string;
    content: string;
  };
};
