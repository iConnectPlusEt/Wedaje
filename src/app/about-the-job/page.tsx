import { redirect } from "next/navigation";

// The job page moved to /earn.
export default function AboutTheJob() {
  redirect("/earn");
}
