import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Entegrasyon testleri ortak Redis/Postgres state'ine (örn. current_week pointer)
    // dokunuyor; dosyaları sıralı koşmak cross-file race'leri (ör. bir testin afterAll'ı
    // diğerinin anahtarını silmesi) önler. Saf birim testler için maliyet ihmal edilebilir.
    fileParallelism: false,
  },
});
