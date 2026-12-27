import type { AlertBoxTone, StatusBadgeTone } from '../../../core/ui';

export type ChronicSubgroupKey =
  | 'csu'
  | 'cindu'
  | 'csu_cindu'
  | 'angioedema_only';

export type ChronicScaleKey = 'UAS7' | 'UCT' | 'AAS7' | 'AECT';

export type SubgroupAccentColorKey = 'primary' | 'warning' | 'info' | 'danger';

export interface ChronicScaleDefinition {
  key: ChronicScaleKey;
  name: string;
  rowLabel: string;
  rowMeta: string;
  durationOrCount: string;
  summary: string;
  badgeTone: StatusBadgeTone;
}

export interface ChronicSubgroupItem {
  key: ChronicSubgroupKey;
  shortLabel: string;
  title: string;
  heroTitle: string;
  heroSubtitle: string;
  subtitle: string;
  badgeLabel: string;
  badgeTone: StatusBadgeTone;
  accentColorKey: SubgroupAccentColorKey;
  alertTitle: string;
  alertMessage: string;
  alertTone: AlertBoxTone;
  recommendation: string;
  scales: ReadonlyArray<ChronicScaleKey>;
}

export const DEFAULT_CHRONIC_SUBGROUP: ChronicSubgroupKey = 'csu';

export const CHRONIC_SUBGROUP_ORDER: ReadonlyArray<ChronicSubgroupKey> = [
  'csu',
  'cindu',
  'csu_cindu',
  'angioedema_only',
];

export const CHRONIC_SCALE_DEFINITIONS: Record<
  ChronicScaleKey,
  ChronicScaleDefinition
> = {
  UAS7: {
    key: 'UAS7',
    name: 'Điểm hoạt động mày đay 7 ngày',
    rowLabel: 'UAS7 — hoạt động bệnh 7 ngày',
    rowMeta: '7 ngày',
    durationOrCount: '7 ngày',
    summary:
      'Ghi nhận mức độ sẩn phù và ngứa mỗi ngày trong 7 ngày liên tiếp để bác sĩ đánh giá độ nặng.',
    badgeTone: 'teal',
  },
  UCT: {
    key: 'UCT',
    name: 'Thang kiểm soát mày đay',
    rowLabel: 'UCT — mức kiểm soát',
    rowMeta: '4 câu',
    durationOrCount: '4 câu',
    summary:
      'Đánh giá mức độ kiểm soát triệu chứng và ảnh hưởng sinh hoạt trong 4 tuần gần nhất.',
    badgeTone: 'info',
  },
  AAS7: {
    key: 'AAS7',
    name: 'Điểm hoạt động phù mạch 7 ngày',
    rowLabel: 'AAS7 — nếu có phù mạch',
    rowMeta: '7 ngày',
    durationOrCount: '7 ngày · nếu có phù mạch',
    summary:
      'Theo dõi tần suất, thời gian kéo dài và mức độ nặng của các đợt sưng phù mạch trong 7 ngày.',
    badgeTone: 'warning',
  },
  AECT: {
    key: 'AECT',
    name: 'Thang kiểm soát phù mạch',
    rowLabel: 'AECT — kiểm soát phù mạch',
    rowMeta: '5 câu',
    durationOrCount: '5 câu',
    summary:
      'Đánh giá khả năng kiểm soát các cơn phù mạch và mức độ đáp ứng điều trị trong 4 tuần qua.',
    badgeTone: 'warning',
  },
};

export const CHRONIC_SUBGROUPS: Record<
  ChronicSubgroupKey,
  ChronicSubgroupItem
> = {
  csu: {
    key: 'csu',
    shortLabel: 'CSU',
    title: 'CSU — mạn tính tự phát',
    heroTitle: 'Mày đay mạn tính tự phát (CSU)',
    heroSubtitle: 'Đến cơ sở y tế để quản lý và điều trị lâu dài.',
    subtitle: 'Quản lý và điều trị lâu dài · UAS7, UCT, AAS7, AECT',
    badgeLabel: 'Tự phát · ≥ 6 tuần',
    badgeTone: 'teal',
    accentColorKey: 'primary',
    alertTitle: 'Lưu ý theo dõi dài hạn',
    alertMessage:
      'Triệu chứng thường kéo dài và tái phát không rõ yếu tố kích thích trực tiếp. Nên ghi nhật ký đầy đủ để bác sĩ tối ưu phác đồ điều trị.',
    alertTone: 'info',
    recommendation:
      'Hoàn thành bộ câu hỏi mạn tính và duy trì theo dõi nhật ký UAS7 hằng ngày. Nếu có kèm sưng phù mạch, bổ sung theo dõi AAS7 và AECT.',
    scales: ['UAS7', 'UCT', 'AAS7', 'AECT'],
  },
  cindu: {
    key: 'cindu',
    shortLabel: 'CIndU',
    title: 'CIndU — mạn tính cảm ứng',
    heroTitle: 'Mày đay mạn tính cảm ứng (CIndU)',
    heroSubtitle: 'Cần test kích thích chuyên sâu (test lạnh, test áp lực) · UCT.',
    subtitle: 'Cần test kích thích chuyên sâu (test lạnh, test áp lực) · UCT',
    badgeLabel: 'Cảm ứng · Cần test',
    badgeTone: 'info',
    accentColorKey: 'info',
    alertTitle: 'Cần test kích thích chuyên sâu',
    alertMessage:
      'Triệu chứng có thể khởi phát bởi yếu tố vật lý (lạnh, áp lực, nhiệt, cọ xát...). Bác sĩ sẽ cân nhắc thực hiện test kích thích chuyên sâu tại phòng khám.',
    alertTone: 'warning',
    recommendation:
      'Ghi lại cụ thể yếu tố nghi ngờ gây khởi phát triệu chứng trước khi đi khám và theo dõi mức độ kiểm soát bằng thang UCT.',
    scales: ['UCT'],
  },
  csu_cindu: {
    key: 'csu_cindu',
    shortLabel: 'CSU + CIndU',
    title: 'CSU đồng mắc CIndU',
    heroTitle: 'CSU đồng mắc CIndU',
    heroSubtitle: 'Test chuyên sâu + quản lý lâu dài · đủ 4 thang điểm.',
    subtitle: 'Test chuyên sâu + quản lý lâu dài · đủ 4 thang điểm',
    badgeLabel: 'Đồng mắc · 4 thang điểm',
    badgeTone: 'warning',
    accentColorKey: 'warning',
    alertTitle: 'Kết hợp theo dõi và test chuyên sâu',
    alertMessage:
      'Người bệnh có thể vừa có đợt tự phát vừa bùng phát khi gặp kích thích vật lý. Cần kết hợp test chuyên sâu và quản lý điều trị lâu dài.',
    alertTone: 'warning',
    recommendation:
      'Chuẩn bị đầy đủ thông tin về cả triệu chứng tự phát lẫn yếu tố kích thích nghi ngờ, đồng thời theo dõi đủ 4 thang điểm trước tái khám.',
    scales: ['UAS7', 'UCT', 'AAS7', 'AECT'],
  },
  angioedema_only: {
    key: 'angioedema_only',
    shortLabel: 'Phù mạch',
    title: 'Phù mạch đơn thuần',
    heroTitle: 'Phù mạch đơn thuần',
    heroSubtitle: 'Đến cơ sở y tế để đánh giá và tìm nguyên nhân.',
    subtitle: 'Đến cơ sở y tế để đánh giá và tìm nguyên nhân',
    badgeLabel: 'Phù mạch · Khám sớm',
    badgeTone: 'danger',
    accentColorKey: 'danger',
    alertTitle: 'Đến cơ sở y tế để đánh giá',
    alertMessage:
      'Phù mạch không kèm sẩn phù cần được bác sĩ thăm khám để tìm nguyên nhân và loại trừ các thể phù mạch đặc biệt cần xử trí riêng.',
    alertTone: 'danger',
    recommendation:
      'Ghi nhận vị trí sưng, thời gian kéo dài, tiền sử dùng thuốc và gia đình; theo dõi diễn tiến bằng thang AAS7 và AECT.',
    scales: ['AAS7', 'AECT'],
  },
};

export const CHRONIC_GUIDANCE_COPY = {
  heroEyebrow: 'PHÂN NHÓM DỰ KIẾN',
  heroTitle: 'Mày đay mạn tính ≥ 6 tuần',
  heroSubtitle: 'Nhánh B · Cảnh báo theo phân nhóm và thang điểm tương ứng.',
  selectorLabel: '4 PHÂN NHÓM DỰ KIẾN',
  scalesSectionTitle: 'CẦN TRẢ LỜI THÊM',
  prefillNote:
    'Các câu đã trả lời ở Bước 3 sẽ được điền sẵn, không phải nhập lại.',
  medicalDisclaimer:
    'Phân nhóm dự kiến mang tính định hướng trước khám, bác sĩ sẽ chẩn đoán xác định tại phòng khám.',
  ctaLabel: 'Bắt đầu bộ câu hỏi mạn tính',
  deferLabel: 'Để sau',
} as const;

export function resolveChronicSubgroup(
  value?: string | null,
): ChronicSubgroupKey {
  if (
    value &&
    CHRONIC_SUBGROUP_ORDER.includes(value as ChronicSubgroupKey)
  ) {
    return value as ChronicSubgroupKey;
  }
  return DEFAULT_CHRONIC_SUBGROUP;
}
