// 神盾计划 UI 定制
(function() {
  function hideUnwantedMenus() {
    // Hide menu items containing these keywords
    const hideKeywords = ['题库中心', '我的笔记', '练习', '考试', '在线考试', '题库', '试题', '试卷练习'];
    const keepKeywords = ['问卷', '调查', '收集', '回收', '数据', '分析', '项目'];
    const menuItems = document.querySelectorAll('.ant-menu-item, .ant-menu-submenu-title, [class*="menu-item"], [class*="nav-item"], a, [role="menuitem"]');
    menuItems.forEach(item => {
      const text = item.textContent || '';
      const shouldHide = hideKeywords.some(kw => text.includes(kw)) && !keepKeywords.some(kw => text.includes(kw));
      if (shouldHide) {
        item.style.display = 'none';
        item.setAttribute('aria-hidden', 'true');
      }
    });
    
    // Also try to hide sidebar sections
    const sidebar = document.querySelector('[class*="sidebar"], [class*="sider"], [class*="aside"]');
    if (sidebar) {
      const links = sidebar.querySelectorAll('a, [role="menuitem"]');
      links.forEach(link => {
        const text = link.textContent || '';
        const shouldHide = hideKeywords.some(kw => text.includes(kw)) && !keepKeywords.some(kw => text.includes(kw));
        if (shouldHide) {
          const parent = link.closest('li, [class*="item"], [class*="menu"]');
          parent && (parent.style.display = 'none');
        }
      });
    }
  }
  
  // Run on load and periodically (SPA navigation)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { hideUnwantedMenus(); setInterval(hideUnwantedMenus, 2000); });
  } else {
    hideUnwantedMenus();
    setInterval(hideUnwantedMenus, 2000);
  }
})();
