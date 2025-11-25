"use client";

import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import RestaurantLayout from "./RestaurantLayout";

export default function RestaurantMapGuard() {
  const { user, isLoaded } = useUser();
  const router = useRouter();
  const [isAccessGranted, setIsAccessGranted] = useState(false);

  useEffect(() => {
    const checkAccess = async () => {
      if (!isLoaded || !user) return;

      // Reload to ensure we have latest metadata
      await user.reload();

      const isPaid = user.publicMetadata?.paid === true;

      if (isPaid) {
        setIsAccessGranted(true);
      } else {
        router.push("/paywall");
      }
    };

    checkAccess();
  }, [isLoaded, user, router]);

  if (!isLoaded) {
    return <div className="flex h-screen items-center justify-center">Loading...</div>;
  }

  if (!isAccessGranted) {
    return <div className="flex h-screen items-center justify-center">Checking access...</div>;
  }

  return <RestaurantLayout />;
}
