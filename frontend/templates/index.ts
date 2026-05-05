/**
 * Phase 7: 小家电行业模板题库
 * 
 * 8 套预设问卷模板，覆盖小家电企业用户研究全场景
 * 云文档 §6.1 定义
 * 
 * 每个模板导出 SurveyJS JSON Schema，可直接渲染或通过 SK API 导入
 */

// ==================== 1. 新品体验反馈问卷 ====================

export const templateNewProductFeedback = {
  title: "新品体验反馈问卷",
  description: "了解用户对新上市小家电产品的使用感受和改进建议",
  showProgressBar: "top" as const,
  pages: [
    {
      name: "basic",
      title: "基本信息",
      elements: [
        {
          type: "radiogroup",
          name: "gender",
          title: "您的性别",
          choices: ["男", "女"],
          isRequired: true,
        },
        {
          type: "dropdown",
          name: "age",
          title: "年龄段",
          choices: ["18-24岁", "25-34岁", "35-44岁", "45-54岁", "55岁以上"],
          isRequired: true,
        },
        {
          type: "checkbox",
          name: "product_type",
          title: "您使用的家电类型",
          choices: ["电饭煲", "空气炸锅", "破壁机", "扫地机器人", "加湿器", "电热水壶", "其他"],
          isRequired: true,
        },
      ],
    },
    {
      name: "experience",
      title: "使用体验",
      elements: [
        {
          type: "rating",
          name: "overall_satisfaction",
          title: "整体满意度",
          rateMin: 1,
          rateMax: 5,
          minRateDescription: "非常不满意",
          maxRateDescription: "非常满意",
          isRequired: true,
        },
        {
          type: "matrix",
          name: "feature_rating",
          title: "请对以下方面评分",
          rows: ["外观设计", "功能实用性", "操作便捷性", "噪音控制", "清洁难度", "价格合理性"],
          columns: ["1分(很差)", "2分(较差)", "3分(一般)", "4分(较好)", "5分(很好)"],
          isRequired: true,
        },
        {
          type: "rating",
          name: "nps",
          title: "您有多大可能向朋友推荐该产品",
          rateMin: 0,
          rateMax: 10,
          minRateDescription: "完全不可能",
          maxRateDescription: "极力推荐",
          isRequired: true,
        },
      ],
    },
    {
      name: "detail",
      title: "详细反馈",
      elements: [
        {
          type: "checkbox",
          name: "best_features",
          title: "您认为产品最突出的优点（最多选3项）",
          choices: ["外观时尚", "功能丰富", "操作简单", "静音效果好", "易于清洁", "性价比高", "智能互联", "做工精良"],
          maxSelectedChoices: 3,
        },
        {
          type: "checkbox",
          name: "pain_points",
          title: "使用中遇到的问题（可多选）",
          choices: ["操作复杂", "噪音过大", "清洁困难", "功能不够用", "质量不稳定", "售后不及时", "无问题"],
        },
        {
          type: "comment",
          name: "suggestions",
          title: "您对产品有什么改进建议？",
          placeholder: "请输入您的建议...",
        },
        {
          type: "file",
          name: "photo",
          title: "上传产品使用照片（可选）",
          acceptedTypes: "image/*",
          maxSize: 5242880,
        },
      ],
    },
  ],
};

// ==================== 2. 售后满意度 NPS 问卷 ====================

export const templateAfterSalesNPS = {
  title: "售后满意度 NPS 问卷",
  description: "测量您对售后服务的满意度和推荐意愿",
  showProgressBar: "top" as const,
  pages: [
    {
      name: "service_info",
      title: "服务信息",
      elements: [
        {
          type: "dropdown",
          name: "service_type",
          title: "您体验的售后服务类型",
          choices: ["维修", "退换货", "安装调试", "使用咨询", "投诉处理"],
          isRequired: true,
        },
        {
          type: "dropdown",
          name: "channel",
          title: "服务渠道",
          choices: ["电话热线", "在线客服", "微信客服", "线下门店", "上门服务"],
          isRequired: true,
        },
      ],
    },
    {
      name: "nps_core",
      title: "NPS 评分",
      elements: [
        {
          type: "rating",
          name: "nps_recommend",
          title: "您有多大可能向朋友推荐我们的售后服务？",
          rateMin: 0,
          rateMax: 10,
          minRateDescription: "完全不可能",
          maxRateDescription: "极力推荐",
          isRequired: true,
        },
        {
          type: "rating",
          name: "satisfaction_speed",
          title: "响应速度满意度",
          rateMin: 1, rateMax: 5,
          minRateDescription: "非常不满意", maxRateDescription: "非常满意",
          isRequired: true,
        },
        {
          type: "rating",
          name: "satisfaction_attitude",
          title: "服务态度满意度",
          rateMin: 1, rateMax: 5,
          minRateDescription: "非常不满意", maxRateDescription: "非常满意",
          isRequired: true,
        },
        {
          type: "rating",
          name: "satisfaction_result",
          title: "问题解决满意度",
          rateMin: 1, rateMax: 5,
          minRateDescription: "非常不满意", maxRateDescription: "非常满意",
          isRequired: true,
        },
      ],
    },
    {
      name: "followup",
      title: "补充反馈",
      elements: [
        {
          type: "comment",
          name: "nps_reason",
          title: "您给出该评分的主要原因是什么？",
          isRequired: true,
        },
        {
          type: "comment",
          name: "improvement",
          title: "您认为售后服务最需要改进的地方是？",
        },
      ],
    },
  ],
};

// ==================== 3. 竞品对比评估问卷 ====================

export const templateCompetitorComparison = {
  title: "竞品对比评估问卷",
  description: "了解用户对不同品牌小家电的认知和偏好",
  showProgressBar: "top" as const,
  pages: [
    {
      name: "brand_awareness",
      title: "品牌认知",
      elements: [
        {
          type: "checkbox",
          name: "known_brands",
          title: "您知道哪些小家电品牌（可多选）",
          choices: ["美的", "苏泊尔", "九阳", "小熊", "小米", "飞利浦", "松下", "戴森", "其他"],
          isRequired: true,
        },
        {
          type: "radiogroup",
          name: "current_brand",
          title: "您目前正在使用的品牌",
          choices: ["美的", "苏泊尔", "九阳", "小熊", "小米", "飞利浦", "松下", "戴森", "其他"],
          isRequired: true,
        },
        {
          type: "comment",
          name: "brand_reason",
          title: "选择该品牌的主要原因？",
        },
      ],
    },
    {
      name: "comparison",
      title: "品牌对比",
      elements: [
        {
          type: "matrix",
          name: "brand_comparison",
          title: "请对您了解的品牌进行评价",
          rows: ["美的", "苏泊尔", "九阳", "小米", "飞利浦"],
          columns: ["1分(很差)", "2分(较差)", "3分(一般)", "4分(较好)", "5分(很好)"],
        },
        {
          type: "ranking",
          name: "priority_factors",
          title: "选购时最看重的因素排序",
          choices: ["品牌知名度", "产品价格", "功能配置", "外观设计", "口碑评价", "售后服务"],
          isRequired: true,
        },
      ],
    },
  ],
};

// ==================== 4. 功能需求 Kano 模型问卷 ====================

export const templateKanoModel = {
  title: "功能需求 Kano 模型问卷",
  description: "识别用户对小家电功能需求的优先级分类",
  showProgressBar: "top" as const,
  pages: [
    {
      name: "kano_intro",
      title: "功能需求评估",
      elements: [
        {
          type: "html",
          name: "kano_explain",
          html: "<div style='padding:12px;background:#f0f9ff;border-radius:8px;font-size:13px;color:#1e40af'>请对每个功能回答两个问题：<br>1️⃣ 如果有这个功能，您觉得怎样？<br>2️⃣ 如果没有这个功能，您觉得怎样？<br><br>这将帮助我们判断哪些功能是必须的、哪些是加分项。</div>",
        },
        {
          type: "dropdown",
          name: "product_category",
          title: "您关注的产品品类",
          choices: ["电饭煲", "空气炸锅", "破壁机", "扫地机器人", "加湿器", "电热水壶"],
          isRequired: true,
        },
      ],
    },
    {
      name: "kano_smart",
      title: "智能功能需求",
      elements: [
        {
          type: "matrix",
          name: "kano_smart_functional",
          title: "如果产品具备以下智能功能，您觉得怎样？",
          rows: ["手机APP远程控制", "语音控制", "自动识别食材", "智能推荐菜谱", "定时预约"],
          columns: ["很喜欢", "理所当然", "无所谓", "勉强接受", "很不喜欢"],
          isRequired: true,
        },
        {
          type: "matrix",
          name: "kano_smart_dysfunctional",
          title: "如果产品不具备以下智能功能，您觉得怎样？",
          rows: ["手机APP远程控制", "语音控制", "自动识别食材", "智能推荐菜谱", "定时预约"],
          columns: ["很喜欢", "理所当然", "无所谓", "勉强接受", "很不喜欢"],
          isRequired: true,
        },
      ],
    },
    {
      name: "kano_basic",
      title: "基础功能需求",
      elements: [
        {
          type: "matrix",
          name: "kano_basic_functional",
          title: "如果产品具备以下基础功能，您觉得怎样？",
          rows: ["保温功能", "多段火力调节", "防干烧保护", "可拆卸清洗", "LED显示"],
          columns: ["很喜欢", "理所当然", "无所谓", "勉强接受", "很不喜欢"],
          isRequired: true,
        },
        {
          type: "matrix",
          name: "kano_basic_dysfunctional",
          title: "如果产品不具备以下基础功能，您觉得怎样？",
          rows: ["保温功能", "多段火力调节", "防干烧保护", "可拆卸清洗", "LED显示"],
          columns: ["很喜欢", "理所当然", "无所谓", "勉强接受", "很不喜欢"],
          isRequired: true,
        },
      ],
    },
  ],
};

// ==================== 5. 购买渠道调查问卷 ====================

export const templatePurchaseChannel = {
  title: "购买渠道调查问卷",
  description: "了解用户购买小家电的渠道偏好和决策因素",
  showProgressBar: "top" as const,
  pages: [
    {
      name: "channel_usage",
      title: "购买渠道",
      elements: [
        {
          type: "checkbox",
          name: "channels_used",
          title: "您通过哪些渠道购买过小家电（可多选）",
          choices: ["京东", "淘宝/天猫", "拼多多", "抖音商城", "小红书商城", "苏宁/国美", "品牌官网", "线下超市", "线下专卖店"],
          isRequired: true,
        },
        {
          type: "radiogroup",
          name: "preferred_channel",
          title: "您最偏好的购买渠道",
          choices: ["京东", "淘宝/天猫", "拼多多", "抖音商城", "品牌官网", "线下门店"],
          isRequired: true,
        },
        {
          type: "comment",
          name: "channel_reason",
          title: "偏好该渠道的主要原因？",
        },
      ],
    },
    {
      name: "decision",
      title: "决策因素",
      elements: [
        {
          type: "ranking",
          name: "decision_factors",
          title: "请按重要性排序影响您购买决策的因素",
          choices: ["价格优惠", "正品保障", "物流速度", "售后便利", "评价口碑", "品类丰富"],
          isRequired: true,
        },
        {
          type: "radiogroup",
          name: "info_source",
          title: "购买前您最常参考的信息来源",
          choices: ["电商平台评价", "亲友推荐", "社交媒体种草", "测评视频", "线下体验", "品牌广告"],
          isRequired: true,
        },
      ],
    },
  ],
};

// ==================== 6. 产品外观设计偏好问卷 ====================

export const templateDesignPreference = {
  title: "产品外观设计偏好问卷",
  description: "收集用户对小家电外观设计的偏好和意见",
  showProgressBar: "top" as const,
  pages: [
    {
      name: "style",
      title: "风格偏好",
      elements: [
        {
          type: "radiogroup",
          name: "design_style",
          title: "您偏好的产品外观风格",
          choices: ["简约现代", "日式清新", "复古怀旧", "科技未来感", "可爱萌系", "商务高端"],
          isRequired: true,
        },
        {
          type: "checkbox",
          name: "preferred_colors",
          title: "您喜欢的产品配色（可多选）",
          choices: ["白色", "黑色", "银灰", "米色/奶茶色", "莫兰迪色系", "马卡龙色系", "金属质感"],
          isRequired: true,
        },
        {
          type: "radiogroup",
          name: "size_preference",
          title: "您偏好哪种尺寸",
          choices: ["迷你便携", "紧凑适中", "标准尺寸", "大容量"],
          isRequired: true,
        },
      ],
    },
    {
      name: "detail_preference",
      title: "细节偏好",
      elements: [
        {
          type: "radiogroup",
          name: "display_type",
          title: "您偏好哪种显示方式",
          choices: ["LED数字显示", "触摸屏", "机械旋钮", "按键式", "无需显示"],
        },
        {
          type: "radiogroup",
          name: "material_preference",
          title: "您偏好哪种材质质感",
          choices: ["磨砂塑料", "亮面塑料", "不锈钢", "玻璃", "陶瓷", "木质"],
        },
        {
          type: "comment",
          name: "design_wish",
          title: "您理想中的小家电外观是什么样的？",
        },
      ],
    },
  ],
};

// ==================== 7. 小家电使用习惯问卷 ====================

export const templateUsageHabit = {
  title: "小家电使用习惯问卷",
  description: "了解用户使用小家电的频率、场景和习惯",
  showProgressBar: "top" as const,
  pages: [
    {
      name: "usage_frequency",
      title: "使用频率",
      elements: [
        {
          type: "checkbox",
          name: "owned_appliances",
          title: "您家中有哪些小家电（可多选）",
          choices: ["电饭煲", "空气炸锅", "破壁机/榨汁机", "电热水壶", "加湿器", "电吹风", "电熨斗", "扫地机器人", "面包机", "酸奶机"],
          isRequired: true,
        },
        {
          type: "matrix",
          name: "usage_frequency",
          title: "您使用以下小家电的频率",
          rows: ["电饭煲", "空气炸锅", "破壁机", "电热水壶", "加湿器"],
          columns: ["每天", "每周数次", "每周1次", "每月数次", "很少使用"],
          isRequired: true,
        },
      ],
    },
    {
      name: "usage_scenario",
      title: "使用场景",
      elements: [
        {
          type: "radiogroup",
          name: "cooking_habit",
          title: "您的烹饪习惯",
          choices: ["几乎不做饭", "偶尔简单烹饪", "经常做饭", "烹饪爱好者"],
          isRequired: true,
        },
        {
          type: "checkbox",
          name: "use_time",
          title: "您通常在什么时间段使用小家电",
          choices: ["早晨(6-9点)", "上午(9-12点)", "中午(12-14点)", "下午(14-18点)", "傍晚(18-20点)", "晚间(20-22点)"],
        },
        {
          type: "radiogroup",
          name: "household_size",
          title: "家庭人口数",
          choices: ["1人", "2人", "3人", "4人", "5人及以上"],
        },
        {
          type: "comment",
          name: "pain_point",
          title: "日常使用小家电最困扰您的问题是什么？",
        },
      ],
    },
  ],
};

// ==================== 8. 品牌认知度问卷 ====================

export const templateBrandAwareness = {
  title: "品牌认知度问卷",
  description: "测量小家电品牌在用户心中的认知和印象",
  showProgressBar: "top" as const,
  pages: [
    {
      name: "recall",
      title: "品牌回忆",
      elements: [
        {
          type: "comment",
          name: "unaided_recall",
          title: "说到小家电，您最先想到哪些品牌？（请直接输入，不要搜索）",
          isRequired: true,
        },
        {
          type: "checkbox",
          name: "aided_recall",
          title: "以下品牌您听说过哪些（可多选）",
          choices: ["美的", "苏泊尔", "九阳", "小熊", "小米/米家", "飞利浦", "松下", "戴森", "北鼎", "摩飞", "利仁", "奥克斯"],
          isRequired: true,
        },
      ],
    },
    {
      name: "brand_image",
      title: "品牌形象",
      elements: [
        {
          type: "matrix",
          name: "brand_image_perception",
          title: "您对以下品牌的第一印象",
          rows: ["美的", "苏泊尔", "九阳", "小米", "飞利浦"],
          columns: ["高品质", "性价比", "创新", "时尚", "传统", "没印象"],
        },
        {
          type: "radiogroup",
          name: "trust_factor",
          title: "您最信任的品牌来自",
          choices: ["专业家电品牌", "互联网品牌", "国际品牌", "新兴小众品牌"],
          isRequired: true,
        },
        {
          type: "comment",
          name: "brand_association",
          title: "提到您最常购买的品牌，您会联想到哪3个词？",
          isRequired: true,
        },
      ],
    },
  ],
};

// ==================== 模板索引 ====================

export interface SurveyTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  schema: Record<string, unknown>;
}

export const ALL_TEMPLATES: SurveyTemplate[] = [
  { id: "new-product-feedback", name: "新品体验反馈问卷", description: "新品上市后收集用户使用感受", category: "产品", schema: templateNewProductFeedback },
  { id: "after-sales-nps", name: "售后满意度 NPS 问卷", description: "测量用户推荐意愿", category: "服务", schema: templateAfterSalesNPS },
  { id: "competitor-comparison", name: "竞品对比评估问卷", description: "了解用户对竞品的认知和偏好", category: "市场", schema: templateCompetitorComparison },
  { id: "kano-model", name: "功能需求 Kano 模型问卷", description: "识别用户对功能需求的优先级", category: "产品", schema: templateKanoModel },
  { id: "purchase-channel", name: "购买渠道调查问卷", description: "了解用户购买决策渠道", category: "市场", schema: templatePurchaseChannel },
  { id: "design-preference", name: "产品外观设计偏好问卷", description: "收集外观设计意见", category: "设计", schema: templateDesignPreference },
  { id: "usage-habit", name: "小家电使用习惯问卷", description: "了解用户使用频率和场景", category: "用户", schema: templateUsageHabit },
  { id: "brand-awareness", name: "品牌认知度问卷", description: "测量品牌在用户心中的位置", category: "品牌", schema: templateBrandAwareness },
];

export function getTemplateById(id: string): SurveyTemplate | undefined {
  return ALL_TEMPLATES.find(t => t.id === id);
}

export function getTemplatesByCategory(category: string): SurveyTemplate[] {
  return ALL_TEMPLATES.filter(t => t.category === category);
}
