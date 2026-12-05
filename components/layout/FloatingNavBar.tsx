import { getAccount } from "@/lib/auth";
import FloatingNavBarClient from "./FloatingNavBarClient";

export default async function FloatingNavbar() {
  const account = await getAccount();
  return <FloatingNavBarClient account={account ? { admin: account.profile.role === "admin" } : null} />;
}
