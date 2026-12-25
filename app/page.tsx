import type { Metadata } from "next";
import { LoginPage } from "@/components/login/LoginPage";

export const metadata: Metadata = { title: { absolute: "Hotel Grigal front desk" } };

export default function Page() {
  return <LoginPage />;
}
