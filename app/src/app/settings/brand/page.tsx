import { redirect } from "next/navigation";
import { BrandKits } from "@/components/BrandKits";
import { Header } from "@/components/Header";
import { currentUser } from "@/lib/http";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return (
    <>
      <Header email={user.email} />
      <BrandKits />
    </>
  );
}
