import { Suspense } from "react";
import HomeRouter from "@/components/home-router";
import Splash from "@/components/splash";

export default function Home() {
  return (
    <>
      <Suspense fallback={null}>
        <HomeRouter />
      </Suspense>
      <Splash />
    </>
  );
}
