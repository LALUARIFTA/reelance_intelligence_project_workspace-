tailwind.config = {
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#EEF2FF',
          100: '#E0E7FF',
          200: '#C7D2FE',
          300: '#A5B4FC',
          400: '#818CF8',
          500: '#6366F1',
          600: '#4F46E5',
          700: '#4338CA',
          800: '#3730A3',
          900: '#1E1B4B',
          950: '#141236',
        },
        accent: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          400: '#FBBF24',
          500: '#F59E0B',
          600: '#D97706',
        },
        canvas: '#F2F4F8',
        surface: '#FFFFFF',
      },
      boxShadow: {
        card: '0 14px 40px -14px rgba(15, 23, 42, 0.08), 0 2px 6px -1px rgba(15, 23, 42, 0.03)',
        soft: '0 6px 20px -6px rgba(15, 23, 42, 0.06)',
        pill: '0 4px 14px -2px rgba(30, 27, 75, 0.16)',
      },
      borderRadius: {
        '3xl': '24px',
        '4xl': '28px',
      }
    }
  }
};
