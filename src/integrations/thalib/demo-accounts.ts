import type { Role } from "@/db/schema";
import type { ThalibProfile } from "./types";

/**
 * Akun demo fiktif. Tidak ada data pribadi asli (SPEC §1, §14).
 * Email memakai domain contoh .test, nomor WA berawalan 0800 (fiktif).
 */
export type DemoAccount = ThalibProfile & { role: Role; username: string; group?: number };

const p = (
  n: number,
  name: string,
  username: string,
  role: Role,
  gender: "ikhwan" | "akhwat",
  city: string,
  group?: number,
): DemoAccount => ({
  thalibId: `th_demo_${username}`,
  name,
  username,
  email: `${username}@contoh.test`,
  phone: `0800-0000-${String(n).padStart(4, "0")}`,
  gender,
  birthDate: `199${n % 10}-0${(n % 9) + 1}-1${n % 10}`,
  city,
  role,
  group,
});

export const DEMO_ACCOUNTS: DemoAccount[] = [
  p(1, "Owner Tabur", "owner", "owner", "ikhwan", "Jakarta"),
  p(2, "Host Tabur", "host", "host", "akhwat", "Depok"),
  p(3, "Ustadz Budi", "pengampu", "pengampu", "ikhwan", "Depok"),
  p(4, "Mentor Hasan", "mentor-hasan", "mentor", "ikhwan", "Bogor"),
  p(5, "Mentor Zahra", "mentor-zahra", "mentor", "akhwat", "Bandung"),
  p(6, "Mentor Yusuf", "mentor-yusuf", "mentor", "ikhwan", "Bekasi"),
  // 12 petani di 3 grup
  p(11, "Faiz Ramadhan", "faiz", "petani", "ikhwan", "Jakarta", 0),
  p(12, "Nadia Putri", "nadia", "petani", "akhwat", "Bandung", 0),
  p(13, "Rafi Pratama", "rafi", "petani", "ikhwan", "Bogor", 0),
  p(14, "Salma Azzahra", "salma", "petani", "akhwat", "Depok", 0),
  p(15, "Dimas Saputra", "dimas", "petani", "ikhwan", "Tangerang", 1),
  p(16, "Aisyah Nur", "aisyah", "petani", "akhwat", "Bekasi", 1),
  p(17, "Bilal Akbar", "bilal", "petani", "ikhwan", "Semarang", 1),
  p(18, "Hana Kamila", "hana", "petani", "akhwat", "Yogyakarta", 1),
  p(19, "Umar Fadhil", "umar", "petani", "ikhwan", "Surabaya", 2),
  p(20, "Laila Safitri", "laila", "petani", "akhwat", "Malang", 2),
  p(21, "Rizki Maulana", "rizki", "petani", "ikhwan", "Medan", 2),
  p(22, "Zainab Husna", "zainab", "petani", "akhwat", "Makassar", 2),
  // Petani baru: belum punya tiket/kelas — untuk mencoba alur dari awal
  p(23, "Ahmad Baru", "ahmad", "petani", "ikhwan", "Jakarta"),
  p(24, "Maryam Baru", "maryam", "petani", "akhwat", "Bandung"),
];
