import type { NavigatorScreenParams } from '@react-navigation/native';
import type { MedicalRecordStatus } from '../../contracts/medicalRecord.contract';

export type AuthStackParamList = {
  Login: undefined;
  Signup: undefined;
  ForgotPassword: undefined;
  OtpResetPassword: { phone?: string; email?: string } | undefined;
};

export type ProfileStackParamList = {
  ProfileHome: undefined;
  NotificationSettings: undefined;
  ChangePassword: undefined;
};

export type NotificationStackParamList = {
  NotificationList: undefined;
};

export type PatientRecordStackParamList = {
  MedicalRecordHistory: undefined;
  ClassifyStart: undefined;
  CreateMedicalRecord: { templateId?: string } | undefined;
  MedicalRecordDetail: { medicalRecordId: string };
  PatientLabResult: { medicalRecordId: string; labRequestId?: string };
  PatientPrescription: { medicalRecordId: string };
};

export type Uas7StackParamList = {
  Uas7DailyScore: undefined;
  Uas7History: { medicalRecordId?: string } | undefined;
};

export type LesionStackParamList = {
  LesionEpisodeList: { medicalRecordId?: string } | undefined;
  LesionEpisodeForm:
    | { medicalRecordId?: string; episodeId?: string }
    | undefined;
  LesionLocation: { episodeId: string };
  LesionPhoto: { locationId: string; episodeId?: string };
};

export type PatientTabsParamList = {
  HomeRecords: NavigatorScreenParams<PatientRecordStackParamList> | undefined;
  Uas7Tab: NavigatorScreenParams<Uas7StackParamList> | undefined;
  LesionTab: NavigatorScreenParams<LesionStackParamList> | undefined;
  NotificationsTab:
    | NavigatorScreenParams<NotificationStackParamList>
    | undefined;
  ProfileTab: NavigatorScreenParams<ProfileStackParamList> | undefined;
};

export type DoctorWorkspaceStackParamList = {
  DoctorPatientsList: undefined;
  DoctorPatientCreate: undefined;
  DoctorPendingQueue:
    | {
        initialPatientId?: string;
        initialPatientName?: string;
        initialStatus?: MedicalRecordStatus | 'all';
      }
    | undefined;
  DoctorCaseDetail: { medicalRecordId: string; patientId?: string };
};

export type DoctorTabsParamList = {
  DoctorWorkspaceTab:
    | NavigatorScreenParams<DoctorWorkspaceStackParamList>
    | undefined;
  DoctorNotificationsTab:
    | NavigatorScreenParams<NotificationStackParamList>
    | undefined;
  DoctorProfileTab: NavigatorScreenParams<ProfileStackParamList> | undefined;
};

export interface ClinicalFlowScreenParams {
  medicalRecordId: string;
  assignedDoctorId: string;
  labRequestId?: string;
}

export type ClinicalFlowParamList = {
  LabRequest: ClinicalFlowScreenParams;
  LabResultEntry: ClinicalFlowScreenParams;
  Prescription: ClinicalFlowScreenParams;
};

export type DoctorRootStackParamList = {
  DoctorTabs: NavigatorScreenParams<DoctorTabsParamList> | undefined;
  ClinicalFlow: {
    screen: keyof ClinicalFlowParamList;
    params: ClinicalFlowScreenParams;
  };
};

export type RootParamList = {
  AuthStack: NavigatorScreenParams<AuthStackParamList> | undefined;
  PatientTabs: NavigatorScreenParams<PatientTabsParamList> | undefined;
  DoctorRootStack: NavigatorScreenParams<DoctorRootStackParamList> | undefined;
};
