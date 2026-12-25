import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
export default function Trends({ data }: { data: any[] }) {
  return (
    <ResponsiveContainer height={280} width="100%">
      <LineChart data={data}>
        <XAxis dataKey="day" />
        <YAxis allowDecimals={false} />
        <Tooltip />
        <Legend />
        {["applications", "payments", "certificates"].map((k, i) => (
          <Line
            key={k}
            dataKey={k}
            stroke={["#0047ff", "#008466", "#9144cc"][i]}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
