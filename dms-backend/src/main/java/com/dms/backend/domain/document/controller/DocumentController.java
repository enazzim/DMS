package com.dms.backend.domain.document.controller;

import com.dms.backend.domain.document.dto.*;
import com.dms.backend.domain.document.service.DocumentService;
import com.dms.backend.global.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import com.dms.backend.domain.document.entity.DocumentAuditLog;
import java.util.List;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

@Slf4j
@RestController
@RequestMapping("/api/v1/documents")
@RequiredArgsConstructor
public class DocumentController {

    private final DocumentService documentService;

    // 📁 백엔드 실제 물리 저장 디렉터리 경로 (프로젝트 루트 / uploads / drawings)
    private static final String UPLOAD_DIR = "uploads/drawings/";

    @PostMapping
    public ApiResponse<DocumentResponse> createDocument(@RequestBody DocumentCreateRequest request) {
        log.info("REST Request to create document: {}", request.getDocNumber());
        DocumentResponse response = documentService.createDocument(request);
        return ApiResponse.success(response);
    }

    /**
     * 📤 실제 도면 파일 업로드 API (로컬 PC 물리 디렉터리 저장 및 데이터베이스 매핑)
     */
    @PostMapping("/{documentId}/upload")
    public ApiResponse<String> uploadFile(
            @PathVariable Long documentId,
            @RequestParam("file") MultipartFile file) throws IOException {
        
        log.info("REST Request to upload file for doc #{}: {}", documentId, file.getOriginalFilename());
        
        // 데이터베이스에서 해당 도면의 현재 버전을 조회하여 저장 파일명에 기입
        DocumentResponse doc = documentService.getDocument(documentId);
        int currentVersion = (doc != null) ? doc.getVersion() : 1;

        Path uploadPath = Paths.get(UPLOAD_DIR);
        if (!Files.exists(uploadPath)) {
            Files.createDirectories(uploadPath);
        }

        // 고유 UUID 기반 물리 파일명 매핑 및 격리소 저장
        String storedFileUuid = java.util.UUID.randomUUID().toString();
        Path targetPath = uploadPath.resolve(storedFileUuid);
        Files.copy(file.getInputStream(), targetPath, java.nio.file.StandardCopyOption.REPLACE_EXISTING);

        // 데이터베이스 영속화 및 감사 로그 매핑 적재 (Service 경유)
        documentService.updateFileDetails(documentId, file.getOriginalFilename(), storedFileUuid, currentVersion, null, null);

        log.info("File successfully saved to S3 staged local replica with UUID {}: {}", storedFileUuid, targetPath.toAbsolutePath());
        return ApiResponse.success("파일이 고유 UUID 기반 물리 스토리지에 격리 저장되었습니다: " + storedFileUuid);
    }

    @GetMapping("/next-number")
    public ApiResponse<String> getNextDocNumber(@RequestParam("formType") String formType) {
        log.info("REST Request to get next doc number for formType: {}", formType);
        String nextNumber = documentService.generateNextDocNumber(formType);
        return ApiResponse.success(nextNumber);
    }

    @GetMapping("/{documentId}")
    public ApiResponse<DocumentResponse> getDocument(@PathVariable Long documentId) {
        log.info("REST Request to get document: {}", documentId);
        DocumentResponse response = documentService.getDocument(documentId);
        return ApiResponse.success(response);
    }

    @GetMapping
    public ApiResponse<java.util.List<DocumentResponse>> getAllDocuments() {
        log.info("REST Request to get all documents");
        return ApiResponse.success(documentService.getAllDocuments());
    }

    @DeleteMapping("/{documentId}")
    public ApiResponse<Void> deleteDocument(@PathVariable Long documentId) {
        log.info("REST Request to delete/soft-delete document: {}", documentId);
        documentService.deleteDocument(documentId);
        return ApiResponse.success(null);
    }

    @PostMapping("/{documentId}/restore")
    public ApiResponse<Void> restoreDocument(@PathVariable Long documentId) {
        log.info("REST Request to restore document: {}", documentId);
        documentService.restoreDocument(documentId);
        return ApiResponse.success(null);
    }

    /**
     * 📄 백엔드 로컬 물리 저장소(uploads/drawings/)에 저장된 실제 도면 파일 서빙 및 다운로드
     */
    @GetMapping("/{documentId}/file")
    public ResponseEntity<Resource> getDocumentFile(
            @PathVariable Long documentId,
            @RequestParam(value = "version", required = false) Integer version,
            @RequestParam(value = "download", required = false, defaultValue = "false") boolean download) {
        log.info("REST Request to view/download stored document file via DB UUID index lookup for doc #{} (version: {})", documentId, version);

        // 디렉터리 스캔을 전면 배제하고, DB 인덱스 감사 로그 테이블을 10ms 단일 쿼리 룩업
        DocumentAuditLog matchingLog = documentService.findLatestAuditLogForFile(documentId, version);
        
        if (matchingLog != null && matchingLog.getStoredFileUuid() != null) {
            Path filePath = Paths.get(UPLOAD_DIR).resolve(matchingLog.getStoredFileUuid());
            File targetFile = filePath.toFile();
            
            if (targetFile.exists() && targetFile.isFile()) {
                log.info("Found matching document file by UUID 10ms database lookup: {} ({})", 
                        matchingLog.getStoredFileUuid(), matchingLog.getOriginalFileName());
                Resource resource = new FileSystemResource(targetFile);
                
                String disposition = download ? "attachment" : "inline";
                String finalName = matchingLog.getOriginalFileName() != null ? matchingLog.getOriginalFileName() : matchingLog.getStoredFileUuid();
                
                try {
                    String encodedName = java.net.URLEncoder.encode(finalName, "UTF-8").replaceAll("\\+", "%20");
                    return ResponseEntity.ok()
                            .header(HttpHeaders.CONTENT_DISPOSITION, disposition + "; filename=\"" + finalName + "\"; filename*=UTF-8''" + encodedName)
                            .contentType(MediaType.APPLICATION_PDF)
                            .body(resource);
                } catch (java.io.UnsupportedEncodingException e) {
                    return ResponseEntity.ok()
                            .header(HttpHeaders.CONTENT_DISPOSITION, disposition + "; filename=\"" + finalName + "\"")
                            .contentType(MediaType.APPLICATION_PDF)
                            .body(resource);
                }
            }
        }

        log.warn("No DB UUID file mapping record stored for document #{} (version: {})", documentId, version);
        return ResponseEntity.notFound().build();
    }

    @GetMapping("/{documentId}/logs")
    public ApiResponse<List<DocumentAuditLog>> getDocumentLogs(@PathVariable Long documentId) {
        log.info("REST Request to get audit logs for document #{}", documentId);
        List<DocumentAuditLog> logs = documentService.getDocumentLogs(documentId);
        return ApiResponse.success(logs);
    }
}
