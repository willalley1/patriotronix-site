import type { Metadata } from "next";
import { connection } from "next/server";

import { DepartmentPageView, departmentMetadata } from "../../department-pages";

type DepartmentPageProps = {
  params: Promise<{ department: string }>;
};

export async function generateMetadata({ params }: DepartmentPageProps): Promise<Metadata> {
  const { department } = await params;
  return departmentMetadata(department);
}

export default async function DepartmentAliasPage({ params }: DepartmentPageProps) {
  await connection();
  const { department } = await params;
  return <DepartmentPageView departmentHandle={department} />;
}
