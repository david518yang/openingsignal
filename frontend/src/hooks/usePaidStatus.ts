import { useUser } from "@clerk/nextjs";

export function usePaidStatus() {
  const { user, isLoaded } = useUser();

  const isPaid = user?.publicMetadata?.paid === true;

  return {
    isPaid,
    isLoaded,
    user,
  };
}
