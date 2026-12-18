/**
 * Thay thế react-style-singleton (dùng bởi react-remove-scroll trong Radix Dialog) để không chèn thẻ <style>
 * lúc chạy, vì CSP "default-src 'self'" chặn style inline. CSS khoá cuộn tương ứng nằm tĩnh trong index.css
 * (body[data-scroll-locked]). Thuộc tính data-scroll-locked vẫn do react-remove-scroll-bar đặt qua DOM.
 */
type StyleProps = { styles: string; dynamic?: boolean };

export const stylesheetSingleton = () => ({
  add: (_css: string) => undefined,
  remove: () => undefined,
});
export const styleHookSingleton =
  () => (_styles: string, _isDynamic?: boolean) =>
    undefined;
export const styleSingleton = () => (_props: StyleProps) => null;
