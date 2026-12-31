import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Table, Button, Alert, Spin, Tooltip } from 'antd';
import { LeftOutlined, RightOutlined, PrinterOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { TableRef } from 'antd/es/table';
import { getYearlySchedule, getMasjidToday, getMembers, getContacts, type Contact, type YearlyScheduleMember } from '../../services/api';
import YearlyPrintSheet from './YearlyPrintSheet';
import './YearlyScheduleView.css';

const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export default function YearlyScheduleView() {
  const [year, setYear] = useState(() => getMasjidToday().year);
  const [members, setMembers] = useState<YearlyScheduleMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const tableRef = useRef<TableRef>(null);
  // Print / Save as PDF: the phones come from the members list (fetched once, when first asked).
  const [phones, setPhones] = useState<Map<string, string> | null>(null);
  const [printing, setPrinting] = useState(false);
  const [contacts, setContacts] = useState<Contact[] | null>(null);
  const printSheet = async () => {
    setPrinting(true);
    try {
      // Homes' phones: logged-in only (GET /api/members needs a login - a guest's sheet has no phone column).
      // Who to call (Settings > Help: Muaddin, Masjid committee, About this app): public, as in Settings.
      const [list, who] = await Promise.all([
        phones ? null : getMembers().catch(() => []),
        contacts ? null : getContacts().catch(() => []),
      ]);
      if (list) setPhones(new Map(list.map((m) => [String(m.id), m.phone || ''])));
      if (who) setContacts(who);
    } finally {
      // Let the sheet render with the phones, then open the print dialog.
      setTimeout(() => { setPrinting(false); window.print(); }, 60);
    }
  };

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await getYearlySchedule(year);
        setMembers(data.members);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load yearly schedule');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [year]);

  const today = getMasjidToday();
  const isCurrentYear = year === today.year;
  const currentMonthIndex = today.monthIndex;
  const currentDay = today.day;

  const isTodayRow = (record: YearlyScheduleMember) =>
    isCurrentYear &&
    record.months[currentMonthIndex].some((entry) => entry.day === currentDay && entry.swapped !== 'away');

  // Scroll today's home into view once the schedule loads, so landing here
  // (e.g. from the Dashboard's "Food Today" card) doesn't leave the user
  // hunting through the member list for the already-highlighted row.
  useEffect(() => {
    if (!members.length || !isCurrentYear) return;
    const todayRecord = members.find(isTodayRow);
    if (!todayRecord) return;
    const timer = setTimeout(() => {
      tableRef.current?.scrollTo({ key: todayRecord.id });
    }, 50);
    return () => clearTimeout(timer);
  }, [members, isCurrentYear]);

  const columns: ColumnsType<YearlyScheduleMember> = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      width: 160,
      fixed: 'left',
      ellipsis: true,
    },
    ...MONTH_LABELS.map((label, i) => ({
      title: label,
      key: label,
      width: 80,
      align: 'center' as const,
      render: (_: unknown, record: YearlyScheduleMember) => {
        const entries = record.months[i];
        if (entries.length === 0) return '-';

        const nodes = entries.map((entry) => {
          const isToday = isCurrentYear && i === currentMonthIndex && entry.day === currentDay;
          const className =
            entry.swapped === 'away'
              ? 'yearly-schedule-swapped-away'
              : entry.swapped === 'in'
                ? 'yearly-schedule-swapped-in'
                : isToday
                  ? 'yearly-schedule-today-badge'
                  : undefined;
          const inner = <span className={className}>{entry.day}</span>;

          if (!entry.swapped) {
            return <span key={entry.day}>{inner}</span>;
          }

          const tooltipText = entry.otherMemberName
            ? entry.swapped === 'away'
              ? `Swapped to ${entry.otherMemberName}`
              : `Swapped from ${entry.otherMemberName}`
            : entry.swapped === 'away'
              ? 'Swapped away'
              : 'Swapped in';

          return (
            <Tooltip key={`${entry.day}-${entry.swapped}`} title={tooltipText}>
              {inner}
            </Tooltip>
          );
        });

        return nodes.reduce(
          (acc, el, idx) => (idx === 0 ? [el] : [...acc, ', ', el]),
          [] as ReactNode[]
        );
      },
    })),
  ];

  return (
    <div className="m-page yearly-schedule-page">
      <div className="m-page-head">
        <div className="m-page-head-text">
          <h1 className="m-page-title">Yearly Schedule</h1>
          <span className="m-page-sub">Each household's food-duty days, month by month</span>
        </div>
        <div className="yearly-schedule-tools">
        <div className="yearly-schedule-year-nav m-card">
          <Button type="text" icon={<LeftOutlined />} onClick={() => setYear((y) => y - 1)} aria-label="Previous year" />
          <span className="yearly-schedule-year">{year}</span>
          <Button type="text" icon={<RightOutlined />} onClick={() => setYear((y) => y + 1)} aria-label="Next year" />
        </div>
        <Button icon={<PrinterOutlined />} onClick={printSheet} loading={printing} disabled={loading || !members.length} className="yearly-schedule-print">
          Print / PDF
        </Button>
        </div>
      </div>

      <div className="yearly-schedule-legend">
        {isCurrentYear && (
          <span>
            <span className="yearly-schedule-today-badge">{currentDay}</span> today
          </span>
        )}
        <span>
          <span className="yearly-schedule-swapped-in">12</span> swapped in
        </span>
        <span>
          <span className="yearly-schedule-swapped-away">12</span> swapped away
        </span>
      </div>

      {!loading && members.length > 0 && <YearlyPrintSheet year={year} members={members} phones={phones || new Map()} contacts={contacts || []} />}

      {error && <Alert message="Could not load the schedule" description={error} type="error" showIcon />}

      {loading ? (
        <div className="yearly-schedule-loading m-card">
          <Spin size="large" />
        </div>
      ) : (
        <div className="m-card m-table-card">
        <Table
          ref={tableRef}
          columns={columns}
          dataSource={members}
          rowKey="id"
          pagination={false}
          size="small"
          className="yearly-schedule-table"
          scroll={{ x: 'max-content' }}
          rowClassName={(record) => (isTodayRow(record) ? 'yearly-schedule-today-row' : '')}
        />
        </div>
      )}
    </div>
  );
}
