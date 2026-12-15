"use client";

type DeleteButtonProps = {
  action: (formData: FormData) => Promise<void>;
  id: string;
  confirmation: string;
};

export function DeleteButton({ action, id, confirmation }: DeleteButtonProps) {
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(confirmation)) event.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        className="min-h-11 rounded-xl border border-red-300 px-4 text-sm font-semibold text-red-700 hover:bg-red-50"
      >
        Supprimer
      </button>
    </form>
  );
}
