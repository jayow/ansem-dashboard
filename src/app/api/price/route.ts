import { NextResponse } from "next/server";
import { getPrice } from "@/lib/price";

export const revalidate = 60;

export async function GET() {
  const price = await getPrice();
  return NextResponse.json(price);
}
