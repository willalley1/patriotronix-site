import type { Metadata } from "next";
import { connection } from "next/server";

import {
  DepartmentCollectionPageView,
  departmentCollectionMetadata,
} from "../../../department-pages";

type DepartmentCollectionPageProps = {
  params: Promise<{ department: string; collection: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({
  params,
}: DepartmentCollectionPageProps): Promise<Metadata> {
  const { department, collection } = await params;
  return departmentCollectionMetadata(department, collection);
}

export default async function DepartmentCollectionAliasPage({
  params,
  searchParams,
}: DepartmentCollectionPageProps) {
  await connection();
  const [{ department, collection }, rawSearchParams] = await Promise.all([params, searchParams]);
  return (
    <DepartmentCollectionPageView
      departmentHandle={department}
      collectionHandle={collection}
      searchParams={rawSearchParams}
    />
  );
}
