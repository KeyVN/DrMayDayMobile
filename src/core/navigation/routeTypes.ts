import type { NavigatorScreenParams } from '@react-navigation/native';
import type { MedicalRecordStatus } from '../../contracts/medicalRecord.contract';
import type { SlideGender } from '../../contracts/profile.contract';

export type PatientSearchGenderFilter = 'all' | 'male' | 'female' | 'other';

export interface PatientSearchCriteria {
  keyword: string;
  gender: PatientSearchGenderFilter;
  minYear: string;
  maxYear: string;
}
export type AuthStackParamList = {
  Welcome: undefined;
  Login: { prefillIdentifier?: string; hisNotice?: string } | undefined;
  Signup: undefined;
  ForgotPassword: undefined;
  OtpResetPassword: { phone?: string; email?: string } | undefined;
  RedAlertScreening:
    | {
        returnTo?:
          | 'Login'
          | 'Signup'
          | 'ClassifyStart'
          | 'MedicalRecordHistory';
      }
    | undefined;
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
  RedAlertScreening:
    | { returnTo?: 'ClassifyStart' | 'MedicalRecordHistory' }
    | undefined;
  ClassifyStart: undefined;
  CreateMedicalRecord:
    | { templateId?: string; showOverviewMap?: boolean }
    | undefined;
  MedicalRecordDetail: { medicalRecordId: string };
  PatientLabResult: { medicalRecordId: string; labRequestId?: string };
  PatientPrescription: { medicalRecordId: string };
  PreVisitReport: {
    examId: string;
    medicalRecordId?: string;
    followUpDate?: string | null;
  };
  AcuteGuidance:
    | { templateId?: string; hasHighRiskNotice?: boolean }
    | undefined;
  AllergyTriggerScreening:
    | { templateId?: string; branchType?: 'acute' | 'chronic' }
    | undefined;
  ChronicSubgroupGuidance:
    | {
        templateId?: string;
        initialSubgroup?: 'csu' | 'cindu' | 'csu_cindu' | 'angioedema_only';
      }
    | undefined;
  ChronicUas7Day1: { templateId?: string } | undefined;
  RiskWarningScreening:
    | { templateId?: string; branchType?: 'acute' | 'chronic' }
    | undefined;
  PhotoComparisonScreening:
    | { templateId?: string; branchType?: 'acute' | 'chronic' }
    | undefined;
};

export type Uas7StackParamList = {
  Uas7DailyScore: undefined;
  Uas7History: { medicalRecordId?: string } | undefined;
  Aas7Diary: { medicalRecordId?: string; date?: string } | undefined;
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

export interface DoctorClinicalRouteParams {
  medicalRecordId: string;
  patientId?: string;
  examId?: string;
  assignedDoctorId?: string;
  labRequestId?: string;
}

export type DoctorWorkspaceStackParamList = {
  DoctorPatientsList:
    | {
        appliedSearchFilters?: PatientSearchCriteria;
      }
    | undefined;
  DoctorPatientCreate: undefined;
  DoctorPendingQueue:
    | {
        initialPatientId?: string;
        initialPatientName?: string;
        initialStatus?: MedicalRecordStatus | 'all';
      }
    | undefined;
  DoctorCaseDetail: { medicalRecordId: string; patientId?: string };
  DoctorHome: { initialDate?: string } | undefined;
  DoctorSchedule:
    | {
        initialDate?: string;
        filter?: 'today' | 'week' | 'follow_up';
        showHisError?: boolean;
      }
    | undefined;
  DoctorPatientSearch:
    | {
        initialFilters?: PatientSearchCriteria;
      }
    | undefined;
  DoctorPatientSearchResults: {
    filters: PatientSearchCriteria;
  };
  DoctorPatientRecords: {
    patientId: string;
    patientName: string;
    phone?: string;
    gender?: SlideGender;
    yearOfBirth?: number;
    noticeMessage?: string;
  };
  DoctorCreateMedicalRecord: {
    patientId: string;
    patientName: string;
    templateId?: string;
  };

  DoctorPreExamSummary: DoctorClinicalRouteParams;
  DoctorDataSource: DoctorClinicalRouteParams;
  DoctorClinicalRecordHub: DoctorClinicalRouteParams;
  DoctorWheal: DoctorClinicalRouteParams;
  DoctorAngioedema: DoctorClinicalRouteParams;
  DoctorHistory: DoctorClinicalRouteParams;
  DoctorPhysicalExam: DoctorClinicalRouteParams;
  DoctorLabs: DoctorClinicalRouteParams;
  DoctorCinduTest: DoctorClinicalRouteParams;
  DoctorDiagnosis: DoctorClinicalRouteParams;
  DoctorTreatment: DoctorClinicalRouteParams;
  DoctorPhotos: DoctorClinicalRouteParams;
  DoctorFollowUp: DoctorClinicalRouteParams;
  DoctorRecordReviewSign: DoctorClinicalRouteParams;
};

export type DoctorTabsParamList = {
  DoctorWorkspaceTab:
    | NavigatorScreenParams<DoctorWorkspaceStackParamList>
    | undefined;
  DoctorNotificationsTab:
    | NavigatorScreenParams<NotificationStackParamList>
    | undefined;
  DoctorProfileTab: NavigatorScreenParams<ProfileStackParamList> | undefined;
  DoctorHomeTab?: { initialDate?: string } | undefined;
  DoctorPatientsTab?: undefined;
  DoctorScheduleTab?:
    | {
        initialDate?: string;
        filter?: 'today' | 'week' | 'follow_up';
        showHisError?: boolean;
      }
    | undefined;
};

export interface ClinicalFlowScreenParams {
  medicalRecordId: string;
  assignedDoctorId: string;
  labRequestId?: string;
  examId?: string;
  patientId?: string;
}

export type ClinicalFlowParamList = {
  LabRequest: ClinicalFlowScreenParams;
  LabResultEntry: ClinicalFlowScreenParams;
  Prescription: ClinicalFlowScreenParams;
  DoctorClinicalRecordHub: DoctorClinicalRouteParams;
  DoctorWheal: DoctorClinicalRouteParams;
  DoctorAngioedema: DoctorClinicalRouteParams;
  DoctorHistory: DoctorClinicalRouteParams;
  DoctorPhysicalExam: DoctorClinicalRouteParams;
  DoctorLabs: DoctorClinicalRouteParams;
  DoctorCinduTest: DoctorClinicalRouteParams;
  DoctorDiagnosis: DoctorClinicalRouteParams;
  DoctorTreatment: DoctorClinicalRouteParams;
  DoctorPhotos: DoctorClinicalRouteParams;
  DoctorFollowUp: DoctorClinicalRouteParams;
  DoctorRecordReviewSign: DoctorClinicalRouteParams;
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
