import { SignUp } from "@clerk/nextjs";
import { AuthFrame } from "@/components/marketing/AuthFrame";

export default function SignUpPage() {
  return (
    <AuthFrame>
      <SignUp />
    </AuthFrame>
  );
}
