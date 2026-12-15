import * as React from "react";

export interface ActivityLogProps {
  logs: string[];
}

export const ActivityLog: React.FC<ActivityLogProps> = ({ logs }) => (
  <div className="dx-log">
    <div className="dx-log__body">
      {logs.length === 0 ? (
        <span className="dx-log__empty">Sin eventos recientes.</span>
      ) : (
        logs.map((log, index) => (
          <div key={index} className="dx-log__entry">
            {log}
          </div>
        ))
      )}
    </div>
  </div>
);
