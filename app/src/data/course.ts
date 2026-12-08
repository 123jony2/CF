export type DocumentKind = '课程说明' | '个人作业' | '小组案例'

export interface CourseDocument {
  id: string
  title: string
  shortTitle: string
  path: string
  kind: DocumentKind
  summary: string
}

export interface Assignment {
  id: string
  title: string
  due: string
  document: CourseDocument
}

export const documents: CourseDocument[] = [
  {
    id: 'course-home',
    title: '课程通知与课程概览',
    shortTitle: '课程首页原文',
    path: 'README.md',
    kind: '课程说明',
    summary: '课程通知、成绩构成、教材信息、作业安排、案例展示与期末考试说明。',
  },
  {
    id: 'submission-guide',
    title: '作业提交与 AI 使用说明',
    shortTitle: '提交与学术诚信',
    path: 'homework/readme.md',
    kind: '课程说明',
    summary: '提交入口、AI 工具披露方式、资料引用规范与学术诚信要求。',
  },
  ...Array.from({ length: 7 }, (_, index): CourseDocument => {
    const number = String(index + 1).padStart(2, '0')
    const titles = [
      '中国股票市场与上市公司',
      '中国债券市场概览',
      '教材习题',
      'Hola-Kola 项目投资决策',
      '教材习题',
      '教材习题',
      '教材习题',
    ]
    const summaries = [
      '梳理中国股市发展，统计上市公司数量与分布，并完成一家上市公司的个案分析。',
      '研究中国债券市场发展、市场结构、主要券种与相关概念，完成数据图表。',
      '完成指定教材习题；使用计算或绘图工具时须一并提交可运行的源文件。',
      '分析相关现金流，计算 NPV、IRR、回收期与盈利指数，并完成敏感性分析。',
      '完成指定教材习题，并按要求提交 Excel、Notebook 或其他计算文件。',
      '完成课程指定的教材习题，具体页码与题号以作业原文为准。',
      '完成课程指定的教材习题，具体页码与题号以作业原文为准。',
    ]
    return {
      id: `hw-${number}`,
      title: `HW-${number} ${titles[index]}`,
      shortTitle: `HW-${number}`,
      path: `homework/HW-${number}.md`,
      kind: '个人作业',
      summary: summaries[index],
    }
  }),
  {
    id: 'case-questions',
    title: '小组案例思考题',
    shortTitle: '案例思考题',
    path: 'cases/案例思考题.md',
    kind: '小组案例',
    summary: '贵州茅台、宇树科技与长鑫科技三个案例的分析问题与建议方向。',
  },
  {
    id: 'case-guide',
    title: '案例报告和展示要求',
    shortTitle: '报告与展示规范',
    path: 'cases/案例报告和展示要求.md',
    kind: '小组案例',
    summary: '分组方式、展示时长、幻灯片制作建议、报告格式与材料提交规范。',
  },
]

export const assignments: Assignment[] = [
  { id: 'HW-01', title: '中国股票市场与上市公司', due: '2026-12-11', document: documents[2] },
  { id: 'HW-02', title: '中国债券市场概览', due: '2026-12-11', document: documents[3] },
  { id: 'HW-03', title: '教材习题', due: '2026-12-15', document: documents[4] },
  { id: 'HW-04', title: 'Hola-Kola 项目投资决策', due: '2026-12-19', document: documents[5] },
  { id: 'HW-05', title: '教材习题', due: '2026-12-23', document: documents[6] },
  { id: 'HW-06', title: '教材习题', due: '2026-12-27', document: documents[7] },
  { id: 'HW-07', title: '教材习题', due: '2026-12-31', document: documents[8] },
]

export const cases = [
  {
    id: 'C1',
    company: '贵州茅台',
    date: '2026-12-16',
    weekday: '周三',
    focus: '股票估值、敏感性分析、场景分析与同行业比较。',
  },
  {
    id: 'C2',
    company: '宇树科技',
    date: '2026-12-21',
    weekday: '周一',
    focus: '硬科技企业融资、IPO 定价、投资者结构与公司治理。',
  },
  {
    id: 'C3',
    company: '长鑫科技',
    date: '2026-12-23',
    weekday: '周三',
    focus: '资本结构、融资择时、耐心资本与一二级市场定价。',
  },
]

export const submissionLinks = {
  personal: 'https://workspace.jianguoyun.com/inbox/collect/aefeaf6e2d204bceac1c2196b1459a04/submit',
  group: 'https://workspace.jianguoyun.com/inbox/collect/5823f62f1ed3469e86015cae5fe6f5f0/submit',
}

export const repositoryUrl = 'https://github.com/123jony2/CF'
export const sourceUrl = 'https://gitee.com/arlionn/CF'

export function getDocument(path: string) {
  return documents.find((document) => document.path === path)
}
