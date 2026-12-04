import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { Disclaimer } from "./Disclaimer";

const DISCLAIMER_VERSION = "1";

export const FirstUseDisclaimer = () => {
  const { user } = useAuth();

  if (!user?.id) return null;

  return <UserDisclaimer key={user.id} userId={user.id} />;
};

const UserDisclaimer = ({ userId }) => {
  const storageKey = `innovestai.disclaimer.v${DISCLAIMER_VERSION}.${userId}`;
  const [isOpen, setIsOpen] = useState(
    () => localStorage.getItem(storageKey) !== "acknowledged",
  );
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const acknowledge = () => {
    localStorage.setItem(storageKey, "acknowledged");
    setIsOpen(false);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="first-use-disclaimer-title"
      onCancel={(event) => event.preventDefault()}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-xl border border-slate-600 bg-slate-800 p-6 text-slate-100 shadow-xl backdrop:bg-black/70"
    >
      <h2 id="first-use-disclaimer-title" className="mb-4 text-xl font-bold">
        Important information
      </h2>

      <Disclaimer className="text-sm text-slate-300" />

      <button
        type="button"
        onClick={acknowledge}
        className="mt-6 w-full rounded bg-blue-600 px-4 py-2 font-semibold hover:bg-blue-500"
      >
        I understand — continue
      </button>
    </dialog>
  );
};
