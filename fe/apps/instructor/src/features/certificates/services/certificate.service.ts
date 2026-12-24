import { instructorApi } from "@/shared/lib/axios";
import type { Certificate } from "../types/certificate";

export const certificateService = {
  async getCertificates(): Promise<{ data: Certificate[] }> {
    const response = await instructorApi.get("/certificates");
    return response.data;
  },

  async getCertificateById(id: number) {
    const response = await instructorApi.get(`/certificates/${id}`);
    return response.data;
  },

  async createCertificate(file: File): Promise<{ data: Pick<Certificate, "id"> }> {
    const formData = new FormData();
    formData.append("file", file);

    const response = await instructorApi.post("/certificates", formData, {
      headers: { "Content-Type": undefined },
    });
    return response.data;
  },

  async deleteCertificate(id: number) {
    const response = await instructorApi.delete(`/certificates/${id}`);
    return response.data;
  },
};
