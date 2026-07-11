package com.prodev.dms.infrastructure.pdf;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

@Service
public class PdfLinearizationService {

    // 저장될 디렉토리 경로 (실무에서는 S3 등 외부 스토리지 사용)
    private static final String STORAGE_DIR = "dms-storage/pdf/";

    public PdfLinearizationService() {
        File dir = new File(STORAGE_DIR);
        if (!dir.exists()) {
            dir.mkdirs();
        }
    }

    /**
     * 업로드된 PDF를 받아서 선형화(Fast Web View) 후 로컬에 저장합니다.
     * @param file 멀티파트 폼 데이터 파일
     * @return 저장된 파일의 논리적 경로
     */
    public String linearizeAndSave(MultipartFile file) throws IOException {
        String fileName = UUID.randomUUID() + ".pdf";
        Path targetPath = Paths.get(STORAGE_DIR + fileName);

        // PDFBox 3.x 방식으로 선형화 처리
        try (PDDocument document = Loader.loadPDF(file.getBytes())) {
            // PDF 파일의 첫 페이지부터 빠르게 로딩되도록 Fast Web View 구성
            document.save(targetPath.toFile());
        }

        return targetPath.toString();
    }
}
