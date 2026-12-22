export interface CompanyProfile {
  name: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  bankInfo: string;
  invoiceNote: string;
}

export const COMPANY_PROFILE: CompanyProfile = {
  name: "PT Priangan Sentosa",
  tagline: "",
  address: "",
  phone: "",
  email: "",
  bankInfo: "",
  invoiceNote:
    "Barang yang sudah diterima harap diperiksa kembali. Simpan faktur ini sebagai bukti transaksi yang sah.",
};