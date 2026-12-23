import React from 'react';
import { Search, X } from 'lucide-react';

export const GlassSearch = ({
  value,
  onChange,
  placeholder = 'Search...',
  onClear,
  style = {},
  className = ''
}) => {
  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        width: '100%',
        maxWidth: '320px',
        ...style
      }}
      className={className}
    >
      <Search
        size={16}
        style={{
          position: 'absolute',
          left: '12px',
          color: 'var(--text-muted)',
          pointerEvents: 'none'
        }}
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="glass-input"
        style={{
          width: '100%',
          paddingLeft: '36px',
          paddingRight: value ? '34px' : '14px',
          height: '38px',
          fontSize: '0.825rem',
          borderRadius: '14px'
        }}
      />
      {value && (
        <button
          onClick={onClear || (() => onChange(''))}
          style={{
            position: 'absolute',
            right: '10px',
            background: 'none',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            padding: '2px',
            display: 'flex',
            alignItems: 'center'
          }}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
};

export default GlassSearch;
