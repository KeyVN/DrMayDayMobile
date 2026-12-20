import type { AppIconName } from '../../../core/ui';

export interface AcuteGuidanceMilestone {
  id: 'worsening' | 'red_flag' | 'over_6_weeks';
  order: string;
  title: string;
  description: string;
  icon: AppIconName;
  severity: 'warning' | 'danger' | 'info';
  redAlertShortcutLabel?: string;
}

export interface AcuteGuidanceContent {
  badgeLabel: string;
  durationBadgeLabel: string;
  conclusionTitle: string;
  conclusionSummary: string;
  highRiskBannerTitle: string;
  highRiskBannerMessage: string;
  homeCareTitle: string;
  homeCareItems: readonly string[];
  milestonesTitle: string;
  milestonesSubtitle: string;
  milestones: readonly AcuteGuidanceMilestone[];
  disclaimerTitle: string;
  disclaimerMessage: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
}

/**
 * Toàn bộ nội dung tư vấn y khoa Nhánh A (mày đay cấp < 6 tuần) được tách riêng
 * để bác sĩ lâm sàng dễ rà soát và hiệu đính câu chữ mà không cần sửa giao diện.
 */
export const ACUTE_GUIDANCE_CONTENT: AcuteGuidanceContent = {
  badgeLabel: 'Nhánh A · Mức độ thông thường',
  durationBadgeLabel: 'Dưới 6 tuần',
  conclusionTitle: 'Mày đay cấp thông thường',
  conclusionSummary:
    'Qua sàng lọc ban đầu, chưa ghi nhận dấu hiệu nguy hiểm khẩn cấp. Bạn có thể tiếp tục theo dõi tại nhà và khai báo bệnh án để bác sĩ đánh giá kỹ hơn.',
  highRiskBannerTitle: 'Lưu ý từ bước sàng lọc nguy cơ cao',
  highRiskBannerMessage:
    'Bạn đã chọn tiếp tục sau cảnh báo nguy cơ. Nếu triệu chứng không thuyên giảm hoặc xuất hiện dấu hiệu bất thường, hãy đến cơ sở y tế để được bác sĩ thăm khám sớm.',
  homeCareTitle: 'Hướng dẫn theo dõi tại nhà',
  homeCareItems: [
    'Dùng thuốc đúng theo hướng dẫn nếu bạn đã có đơn thuốc của bác sĩ trước đó.',
    'Theo dõi số lượng sẩn phù, mức độ ngứa và thời gian mỗi đợt bùng phát hằng ngày.',
    'Ghi lại thực phẩm, thuốc hoặc yếu tố nghi ngờ khởi phát để trao đổi khi đi khám.',
    'Tránh gãi mạnh và ưu tiên mặc quần áo rộng rãi, thoáng mát để giảm kích ứng da.',
  ],
  milestonesTitle: 'HÃY ĐẾN CƠ SỞ Y TẾ NẾU',
  milestonesSubtitle:
    'Đừng trì hoãn đi khám khi gặp bất kỳ một trong 3 mốc sau:',
  milestones: [
    {
      id: 'worsening',
      order: '1',
      title: 'Triệu chứng nặng lên hoặc lan rộng nhanh',
      description:
        'Sẩn phù xuất hiện dày hơn, lan sang nhiều vùng cơ thể hoặc ngứa nhiều không giảm khi đã theo dõi.',
      icon: 'activity',
      severity: 'warning',
    },
    {
      id: 'red_flag',
      order: '2',
      title: 'Xuất hiện khó thở, sưng môi – lưỡi, chóng mặt',
      description:
        'Đây là dấu hiệu cảnh báo phản ứng toàn thân nguy hiểm, cần được cấp cứu hoặc đánh giá y tế ngay lập tức.',
      icon: 'shield-alert',
      severity: 'danger',
      redAlertShortcutLabel: 'Mở sàng lọc báo động đỏ',
    },
    {
      id: 'over_6_weeks',
      order: '3',
      title: 'Kéo dài quá 6 tuần',
      description:
        'Tình trạng nổi mày đay lặp lại trên 6 tuần cần chuyển sang hướng đánh giá và quản lý mày đay mạn tính.',
      icon: 'clock',
      severity: 'info',
    },
  ],
  disclaimerTitle: 'Lưu ý hiệu đính chuyên môn',
  disclaimerMessage:
    'Nội dung tư vấn cụ thể đang chờ bác sĩ lâm sàng duyệt câu chữ. Thông tin này chỉ mang tính tham khảo và không thay thế chẩn đoán trực tiếp từ bác sĩ.',
  primaryCtaLabel: 'Khai báo chi tiết bệnh án',
  secondaryCtaLabel: 'Để sau',
};
