import axios from 'axios';

export interface ApproverStepDto {
  approverId: number;
  stepSequence: number;
}

export interface ApprovalSubmitRequest {
  documentId: number;
  submitterId: number;
  approverSteps: ApproverStepDto[];
}

export interface ApprovalActionRequest {
  approverId: number;
  isApproved: boolean;
  comment: string;
}

export interface ApprovalRecallRequest {
  actorId: string;
  reason: string;
}

export interface ApprovalDelegateRequest {
  delegateUserId: string;
  delegateStartDate: string; // ISO 8601 String
  delegateEndDate: string;   // ISO 8601 String
}

export interface ApprovalLineResponse {
  approvalLineId: number;
  documentId: number;
  approverId: number;
  stepSequence: number;
  stepStatus: 'WAITING' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'SKIPPED' | 'CANCELLED';
  comment?: string;
  approvedAt?: string;
}

// 1. 결재 상신 API 클라이언트
export async function submitApprovalApi(payload: ApprovalSubmitRequest): Promise<ApprovalLineResponse[]> {
  const response = await axios.post('/api/v1/approvals/submit', payload);
  return response.data.data;
}

// 2. 결재 심사 처리 API 클라이언트
export async function processApprovalApi(approvalLineId: number, payload: ApprovalActionRequest): Promise<ApprovalLineResponse> {
  const response = await axios.post(`/api/v1/approvals/${approvalLineId}/action`, payload);
  return response.data.data;
}

// 3. 기안 회수 API 클라이언트
export async function recallApprovalApi(documentId: number, payload: ApprovalRecallRequest): Promise<void> {
  await axios.post(`/api/v1/approvals/documents/${documentId}/recall`, payload);
}

// 4. 특정 문서의 결재선 조회 API 클라이언트
export async function getApprovalLinesApi(documentId: number): Promise<ApprovalLineResponse[]> {
  const response = await axios.get(`/api/v1/approvals/documents/${documentId}/lines`);
  return response.data.data;
}

// 5. 대결 위임 지정 API 클라이언트
export async function delegateApprovalLineApi(approvalLineId: number, payload: ApprovalDelegateRequest): Promise<ApprovalLineResponse> {
  const response = await axios.post(`/api/v1/approvals/${approvalLineId}/delegate`, payload);
  return response.data.data;
}

// 6. 내가 처리할 결재 대기 목록 조회 API 클라이언트
export async function getMyPendingApprovalsApi(approverId: string): Promise<ApprovalLineResponse[]> {
  const response = await axios.get(`/api/v1/approvals/my-pending`, {
    params: { approverId }
  });
  return response.data.data;
}
