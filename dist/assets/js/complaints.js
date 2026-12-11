/**
 * إرسال الشكاوى مباشرة إلى لوحة تحكم إدارة مؤسسة الجلاء (POST /api/complaints)
 * يدعم إرفاق حتى 10 صور (مع ضغط تلقائي سريع) ويعرض رقم الشكوى مع تنبيه بالاحتفاظ به.
 */
(function () {
  const forms = Array.from(document.querySelectorAll('[data-complaints-form]'));
  if (forms.length === 0) return;

  const config = window.ALGALAA_CONFIG || {};
  const endpoint = (config.endpoints && config.endpoints.complaints) || '/api/complaints';
  const MAX_PHOTOS = 10;

  function compressImageToDataUrl(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onerror = function () {
        reject(new Error('تعذر قراءة الصورة'));
      };
      reader.onload = function () {
        const img = new Image();
        img.onerror = function () {
          reject(new Error('ملف الصورة غير صالح'));
        };
        img.onload = function () {
          const maxDim = 1280;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          try {
            const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
            resolve(dataUrl);
          } catch (err) {
            reject(err);
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  forms.forEach(function (form) {
    const nameInput = form.querySelector('input[name="name"]');
    const phoneInput = form.querySelector('input[name="phone"]');
    const branchInput = form.querySelector('select[name="branch"]');
    const messageInput = form.querySelector('textarea[name="message"]');
    const photosInput = form.querySelector('[data-photos-input]');
    const photosPreview = form.querySelector('[data-photos-preview]');
    const photosCounter = form.querySelector('[data-photos-counter]');
    const submitBtn = form.querySelector('[data-complaint-submit]');
    const feedbackEl = form.querySelector('[data-complaint-feedback]');

    // Live-sync branches dropdown from /data/settings.json (so Cloudflare D1 branch additions appear immediately!)
    fetch('/data/settings.json', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (settings) {
        if (!settings || !Array.isArray(settings.branches) || settings.branches.length < 2) return;
        let sel = form.querySelector('select[name="branch"]');
        if (!sel) {
          const wrap = document.createElement('div');
          wrap.className = 'form-field';
          const lbl = document.createElement('label');
          lbl.setAttribute('for', form.id + '-branch');
          lbl.innerHTML = 'الفرع <span class="required-mark" aria-hidden="true">*</span>';
          sel = document.createElement('select');
          sel.id = form.id + '-branch';
          sel.name = 'branch';
          sel.required = true;
          wrap.appendChild(lbl);
          wrap.appendChild(sel);
          const msgField = messageInput && messageInput.closest('.form-field');
          if (msgField && msgField.parentNode) {
            msgField.parentNode.insertBefore(wrap, msgField);
          }
        }
        const prevVal = sel.value;
        sel.innerHTML = '<option value="">اختر الفرع...</option>';
        settings.branches.forEach(function (b) {
          const opt = document.createElement('option');
          opt.value = b.name;
          opt.textContent = b.name + ' — ' + b.address;
          sel.appendChild(opt);
        });
        if (prevVal) sel.value = prevVal;
      })
      .catch(function () {});

    let selectedImages = [];

    function showError(text) {
      if (!feedbackEl) return;
      feedbackEl.className = 'form-feedback is-error';
      feedbackEl.textContent = text;
      feedbackEl.hidden = false;
    }

    function showSuccess(complaintId) {
      if (!feedbackEl) return;
      feedbackEl.className = 'form-feedback is-success';
      feedbackEl.innerHTML = '';

      const p1 = document.createElement('p');
      p1.style.margin = '0 0 0.45rem';
      p1.textContent =
        'تم استلام شكوتك بنجاح ووصلت مباشرة إلى لوحة تحكم إدارة مؤسسة الجلاء.';

      const refBox = document.createElement('p');
      refBox.style.margin = '0 0 0.45rem';
      refBox.style.fontSize = '1.08rem';
      const strongRef = document.createElement('strong');
      strongRef.textContent = complaintId
        ? 'رقم الشكوى الخاص بك: #' + complaintId
        : 'تم تسجيل الشكوى بنجاح';
      refBox.appendChild(strongRef);

      const keepNote = document.createElement('p');
      keepNote.style.margin = '0';
      keepNote.textContent = complaintId
        ? 'يرجى الاحتفاظ برقم الشكوى (#' +
          complaintId +
          ') للمتابعة عند تواصل الإدارة معك.'
        : 'يرجى الاحتفاظ ببيانات الشكوى للمتابعة عند تواصل الإدارة معك.';

      feedbackEl.appendChild(p1);
      feedbackEl.appendChild(refBox);
      feedbackEl.appendChild(keepNote);
      feedbackEl.hidden = false;
    }

    function renderPhotoPreviews() {
      if (photosCounter) {
        photosCounter.textContent = selectedImages.length + ' / ' + MAX_PHOTOS;
      }
      if (!photosPreview) return;
      photosPreview.innerHTML = '';
      photosPreview.hidden = selectedImages.length === 0;

      selectedImages.forEach(function (dataUrl, idx) {
        const box = document.createElement('div');
        box.className = 'upload-thumb';

        const img = document.createElement('img');
        img.src = dataUrl;
        img.alt = 'صورة مرفقة ' + (idx + 1);

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'upload-thumb-remove';
        removeBtn.setAttribute('aria-label', 'إزالة الصورة');
        removeBtn.textContent = '×';
        removeBtn.addEventListener('click', function () {
          selectedImages.splice(idx, 1);
          renderPhotoPreviews();
        });

        box.appendChild(img);
        box.appendChild(removeBtn);
        photosPreview.appendChild(box);
      });
    }

    if (photosInput) {
      photosInput.addEventListener('change', async function () {
        const files = Array.from(photosInput.files || []);
        photosInput.value = '';
        if (files.length === 0) return;

        const remaining = MAX_PHOTOS - selectedImages.length;
        if (remaining <= 0) {
          showError('الحد الأقصى هو 10 صور فقط لكل شكوى.');
          return;
        }

        const toProcess = files.slice(0, remaining);
        if (files.length > remaining) {
          showError('تم قبول أول ' + remaining + ' صور فقط (الحد الأقصى 10 صور للشكوى).');
        }

        for (const file of toProcess) {
          if (!file.type || !file.type.startsWith('image/')) continue;
          try {
            const compressed = await compressImageToDataUrl(file);
            selectedImages.push(compressed);
          } catch (_) {}
        }
        renderPhotoPreviews();
      });
    }

    form.addEventListener('submit', async function (event) {
      event.preventDefault();

      const liveBranchInput = form.querySelector('select[name="branch"]');
      const name = ((nameInput && nameInput.value) || '').trim();
      const phone = ((phoneInput && phoneInput.value) || '').trim();
      const branch = ((liveBranchInput && liveBranchInput.value) || '').trim();
      const message = ((messageInput && messageInput.value) || '').trim();

      if (name.length < 2) {
        showError('من فضلك اكتب اسمك بشكل صحيح.');
        if (nameInput) nameInput.focus();
        return;
      }

      const cleanDigits = phone.replace(/[^\d+]/g, '');
      if (cleanDigits.length < 10) {
        showError('من فضلك اكتب رقم موبايل صحيح للتواصل معك.');
        if (phoneInput) phoneInput.focus();
        return;
      }

      if (liveBranchInput && !branch) {
        showError('من فضلك اختر الفرع الخاص بالشكوى.');
        liveBranchInput.focus();
        return;
      }

      if (message.length < 8) {
        showError('من فضلك اكتب تفاصيل الشكوى (8 أحرف على الأقل).');
        if (messageInput) messageInput.focus();
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.dataset.originalLabel = submitBtn.textContent;
        submitBtn.textContent =
          selectedImages.length > 0 ? 'جاري رفع الصور وإرسال الشكوى...' : 'جاري إرسال الشكوى...';
      }

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            name: name,
            phone: phone,
            branch: branch,
            message: message,
            images: selectedImages,
          }),
        });

        const data = await response.json().catch(function () {
          return {};
        });

        if (response.ok) {
          showSuccess(data.id);
          form.reset();
          selectedImages = [];
          renderPhotoPreviews();
        } else {
          showError(
            data.error || 'تعذر تسجيل الشكوى حاليًا. من فضلك حاول مرة أخرى بعد لحظات.'
          );
        }
      } catch (_) {
        showError(
          'تعذر الاتصال بخادم الشكاوى حاليًا. تأكد من تشغيل الخادم وحاول مرة أخرى.'
        );
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = submitBtn.dataset.originalLabel || 'إرسال الشكوى للإدارة';
        }
      }
    });
  });
})();
