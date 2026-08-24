import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="text-[15px] text-ink">السهم أو الصفحة مش موجودة.</p>
      <Link href="/" className="text-[13px] text-brass underline">
        الرجوع للرئيسية
      </Link>
    </div>
  );
}
