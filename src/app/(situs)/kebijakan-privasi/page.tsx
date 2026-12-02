import { k } from "@/content/kamus";
import { Card, PageTitle } from "@/components/ui";

export const metadata = { title: k.privasi.judul };

// TODO(produser): teks kebijakan privasi dari tim legal (UU PDP).
export default function KebijakanPrivasi() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title={k.privasi.judul} />
      <Card>
        <p>{k.privasi.placeholder}</p>
      </Card>
    </div>
  );
}
