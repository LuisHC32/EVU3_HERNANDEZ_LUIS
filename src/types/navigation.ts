export type RootStackParamList = {
  TaskList: undefined;
  TaskForm: { taskId?: string } | undefined;
};

export type AuthStackParamList = {
  Login: { notice?: string } | undefined;
  Register: undefined;
  ForgotPassword: undefined;
  ResetPassword: { email: string; message?: string };
};
