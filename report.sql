-- Compare each employee's current assignment with the preceding month-end.
WITH months AS (
 SELECT DISTINCT month, strftime('%Y-%m',month||'-01','-1 month') AS prior
 FROM snapshot WHERE month LIKE '2025-%'
), grid AS (
 SELECT m.*, d.dept,d.name FROM months m CROSS JOIN department d
), movements AS (
 SELECT g.month,g.dept,g.name,
        count(p.employee) AS opening,
        sum(CASE WHEN p.employee IS NOT NULL AND c.employee IS NULL THEN 1 ELSE 0 END) AS separations,
        sum(CASE WHEN c.dept<>p.dept THEN 1 ELSE 0 END) AS outbound
 FROM grid g LEFT JOIN snapshot p ON p.month=g.prior AND p.dept=g.dept
 LEFT JOIN snapshot c ON c.month=g.month AND c.employee=p.employee
 GROUP BY g.month,g.dept,g.name
), current_month AS (
 SELECT g.month,g.dept,count(c.employee) AS closing,coalesce(sum(c.fte),0) AS fte,
        sum(CASE WHEN c.employee IS NOT NULL AND p.employee IS NULL THEN 1 ELSE 0 END) AS hires,
        sum(CASE WHEN c.dept<>p.dept THEN 1 ELSE 0 END) AS inbound
 FROM grid g LEFT JOIN snapshot c ON c.month=g.month AND c.dept=g.dept
 LEFT JOIN snapshot p ON p.month=g.prior AND p.employee=c.employee
 GROUP BY g.month,g.dept
)
SELECT m.month,m.name AS department,opening,hires,separations,inbound,outbound,closing,round(fte,2) AS fte,
       round(200.0*separations/nullif(opening+closing,0),2) AS turnover_pct,
       closing-(opening+hires-separations+inbound-outbound) AS difference
FROM movements m JOIN current_month USING(month,dept)
ORDER BY m.month,m.name;
