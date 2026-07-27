작성일: 2026년 7월 21일
작성자: PRODEV

## 전역 에이전틱 하네스(Agentic Harness) 통제 지침
본 DMS 프로젝트 개발 수행 시 AI 코딩 에이전트는 환각(Hallucination) 및 이상 행동을 차단하기 위해 아래 **'에이전틱 하네스 통제 프레임워크(지시문서 + 가드레일 + 피드백루프 + MCP)'**를 항시 전역 우선 규칙으로 자동 참조합니다.

- **1. 기본 참조 지시문서**: `results/260721_하네스_지시문서_구현가이드.md`
- **2. 기본 참조 가드레일 문서**: `results/260721_하네스_가드레일_설정가이드.md`
- **3. 기본 참조 피드백루프 문서**: `results/260721_하네스_피드백루프_설정가이드.md`
- **4. 기본 참조 MCP연동 문서**: `results/260721_하네스_MCP_연동가이드.md`
- **패키지 위치 규격**: 백엔드는 `com.dms.backend.domain`, 프론트엔드는 `dms-frontend/src/components/` 및 `dms-frontend/src/api/` 구조 준수
- **공통 응답 Wrapper**: 모든 백엔드 REST Controller 구현 시 `com.dms.backend.global.common.ApiResponse` Wrapper 활용
- **작업 수행 순서**: 지시문서의 3절 구현 미션 1(공통 구조) -> 미션 2(DMS Entity) -> 미션 3(Controller/Service) -> 미션 4(React UI) 순서 준수

---

## 전역 코딩 가드레일 (Guardrails & Constraints)
AI 에이전트는 바이브 코딩 진행 시 아래 가드레일 제약 사항을 엄격히 준수해야 합니다.

- **임의 기능/화면 생성 금지 (Scope Freeze)**: 지시문서(`results/260721_하네스_지시문서_구현가이드.md`) 및 미션 프롬프트에 명시되지 않은 신규 화면, 불필요한 유틸리티, 오버 엔지니어링 기능을 임의로 추가하는 행위 전면 금지 (YAGNI 원칙 준수)
- **보안/기밀 통제**: DB 비밀번호, AWS Secret Key 등 인프라 기밀 정보를 소스코드 내에 절대 하드코딩 금지 (`@Value` 또는 `application.yml` 환경변수 참조)
- **파일 수정 통제**: `.env`, `build.gradle`, `application-local.yml` 등 핵심 인프라 설정 파일은 명시적 지시 없이 무단 편집 금지
- **아키텍처 레이어 통제**: REST Controller에서 `JpaRepository` 직접 주입/호출 금지 (반드시 Service 계층을 경유)
- **API 응답 객체 통제**: REST Controller 반환 시 JPA Entity 직접 반환 금지 (반드시 `ApiResponse.of(DTO)` 표준 규격 통일)
- **코드 품질 통제**: `System.out.println()` 및 `e.printStackTrace()` 사용 전면 금지 (반드시 `@Slf4j` 기반 `log.info()`, `log.error()` 활용)
- **결과물 저장 통제**: 분석 보고서 및 가이드 문서는 반드시 `results/` 디렉터리 내에만 생성
- **구현 단위 제약 통제 (Step-by-Step Execution)**: 합의/제안된 구현 순서(Milestones)에 따라 무조건 **단 하나의 단계씩 순차적으로만 구현**해야 합니다. 사용자의 추가 명시적 승인 없이 여러 단계를 임의로 묶거나 한 번에 건너뛰는 행위(Over-processing)는 전면 금지하며, 반드시 각 단계 완료 보고 후 다음 단계 진척에 대해 승인을 받고 수행해야 합니다.

---

## 전역 자율 피드백 루프 (Autonomic Feedback Loop)
AI 에이전트는 코드 작성 및 수정 후 아래 검증 루프를 자율적으로 실행하고 자가 정정해야 합니다.

- **백엔드 검증 실행**: Java/Spring 코드 생성/수정 후 `./gradlew test` 또는 `./gradlew compileJava` 실행하여 컴파일 및 단원 테스트 성공 확인
- **프론트엔드 검증 실행**: React/TypeScript 코드 생성/수정 후 `npx tsc --noEmit`을 실행하여 타입 컴파일 오류 0건 검증
- **오류 자가 정정 (Self-Correction)**: 빌드/검증 실패 발생 시 StackTrace 및 컴파일 에러 원인을 분석하여 소스코드를 즉시 자가 수정 후 재검증 (최대 3회 재시도)

---

## 전역 MCP 연동 지침 (Model Context Protocol Guidelines)
AI 에이전트는 DMS 개발 진행 시 필요에 따라 5대 MCP 서버 및 외부 도구를 적극 활용합니다.

- **Database MCP 연동**: DB 데이터 적재 검증 시 Database MCP를 이용하여 DMS 테이블 데이터 조회 및 검증
- **AWS S3 MCP 연동**: 도면 파일 업로드 테스트 시 S3 버킷 접근성 및 Presigned URL 검증
- **Git / GitHub MCP 연동**: 바이브 코딩 미션 단위 구현 완료 시 Git branch 생성, 커밋 및 PR 자동 상신
- **Web Search MCP 연동**: 외부 기술 사양 미비 시 표준 웹 데이터시트 자동 검색 및 보완
- **Filesystem MCP 연동**: 프로젝트 내 소스코드 파일 및 가이드 문서 안전 탐색 및 편집

---

## 대용량 데이터베이스 성능 튜닝 및 인덱싱 가이드라인 (MariaDB 10ms 보장 규격)
백만 건 이상의 대용량 도면 관리 시스템(DMS) 및 감사 원장 적재 시, 모든 조회와 탐색 속도를 0.01초 이내로 종결하기 위해 다음의 튜닝 설계 원칙을 준수해야 합니다.

- **복합 인덱스 (Composite Index) 구성**: 
  특정 도면의 변경/감사 로그를 시간 역순으로 정렬하는 쿼리는 임시 디스크 정렬(File Sort) 부하를 예외 없이 완벽히 회피할 수 있도록 `(document_id, created_at DESC)` 형태로 정렬 정합성을 갖춘 복합 인덱스를 최우선 구축합니다.
- **사내 품번 검색 가속화**: 
  시제품 단계에서의 `NULL` 값 밀집 상황에 대응하여, `drawing_details` 테이블의 `part_number` 컬럼에 독립 인덱스를 지정하고 데이터 캐시 스캔을 강화합니다.
- **커버링 인덱스 (Covering Index) 활용**: 
  간단한 상태값이나 번호 조회 쿼리 시, 디스크 랜덤 엑세스(Table Random Access) 부하를 완전 차단하기 위해 조회에 사용되는 모든 컬럼을 통째로 포함하는 인덱스 트리 설계를 반영합니다.
- **Buffer Pool 메모리 최적화**: 
  모든 인덱스 블록이 물리 디스크 I/O 없이 메모리 연산만으로 처리될 수 있도록, 데이터베이스 환경 설정(`my.cnf`)의 `innodb_buffer_pool_size`를 가용 RAM의 60~70% 수준으로 할당하여 유지합니다.

- **고유 UUID 기반 물리 파일 매핑 및 감사 로그 룩업 서빙 규격**:
  물리 저장소 내 도면 업로드 시 파일명 중복 충돌을 방지하고 보안성을 극대화하기 위해, 파일 저장소에는 고유 식별자인 `UUID` 형태로 물리 파일을 격리하여 저장합니다. 동시에, 데이터베이스 감사 로그(`DocumentAuditLog`)에 `original_file_name`과 `stored_file_uuid` 컬럼을 매핑하여 영구 기록합니다. 다운로드 또는 구버전 도면 열기 요청 시, 디렉터리 물리 I/O 스캔을 전면 배제하고 데이터베이스의 인덱싱된 감사 로그 레코드 조회를 통해 해당하는 UUID 파일을 단일 쿼리 룩업하여 10ms 이내로 즉각 서빙하도록 아키텍처를 구축해야 합니다.

- **도면 계층(Drawing BOM) 다차원 트리 및 원자재 사양 도면 매핑 규격**:
  조립 도면(Assembly)과 하위 부품 도면(Part)의 구조적 조립 관계를 전개하고 추적할 수 있도록 도면 간의 부모-자식 관계를 정의하는 도면 BOM(Drawing BOM / EBOM)을 구현해야 합니다. 단순 자재(Material) 항목이라 하더라도 볼트, 너트, 전선 등 고유의 공급사 원자재 사양 도면(Material Spec Drawing)이 실재하므로, 각 자재 품목 노드에도 사양 도면 문서(Document)를 1:1로 유연하게 바인딩할 수 있어야 합니다. 또한 도면 상세 화면에서는 조립 구조의 깊이(depth)에 맞추어 하위 공정품 및 원자재 사양 도면들을 다차원(Multi-level) 재귀식 아코디언 트리 뷰로 렌더링하고, 단일 노드 클릭 시 해당 서브 도면 상세 화면으로 안전하게 전이될 수 있도록 네비게이션 정합성을 확보해야 합니다.


