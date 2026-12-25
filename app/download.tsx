import { api, get, run } from "./client";
export function Download({ path, title }: { path: string; title: string }) {
  return (
    <button
      type="button"
      className="outlineBtn"
      onClick={() =>
        run(async () => {
          if (path.endsWith("/receipt")) {
            const { data } = await api.get(path, { responseType: "blob" });
            const link = document.createElement("a");
            link.download = "receipt.pdf";
            link.href = URL.createObjectURL(data);
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 30000);
          } else location.assign((await get(path)).url);
        }, "")
      }
    >
      {title}
    </button>
  );
}
