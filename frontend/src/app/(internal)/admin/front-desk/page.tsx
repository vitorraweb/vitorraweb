"use client";

import { Suspense } from "react";
import { FrontDeskApp } from "@/components/frontdesk/FrontDeskApp";

export default function FrontDeskPage() {
  return <Suspense fallback={null}><FrontDeskApp /></Suspense>;
}
