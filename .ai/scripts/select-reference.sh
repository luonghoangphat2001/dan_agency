#!/usr/bin/env bash
set -euo pipefail

query="${*:-}"
if [[ -z "$query" ]]; then
  cat <<'USAGE'
Usage: scripts/select-reference.sh "<workspace task or question>"
Prints the first reference file to read for this task.
USAGE
  exit 2
fi

normalized="$(printf '%s' "$query" | tr '[:upper:]' '[:lower:]')"

emit() {
  local ref="$1"
  if [[ "$ref" == references/* && -d ".ai/references" ]]; then
    ref=".ai/$ref"
  fi
  printf '%s\n' "reference=$ref"
  printf '%s\n' "reason=$2"
}

case "$normalized" in
  *workspace\ router*|*repo\ selection*|*which\ repo*|*codebase\ selection*|*project\ selection*)
    emit "references/workspace-router.md" "workspace selector clue"
    ;;
  *openclaw*|*serper*|*playwright*|*crawl*|*fetch*|*automate*|*browser\ automation*|*proxy\ http*|*node\ express*|*api_secret*|*bearer\ token*)
    emit "references/openclaw-router.md" "OpenClaw microservice clue"
    ;;
  *hpdevweb*|*hpdevdemo*|*wordpress*|*wp-admin*|*wp-content*|*hpthemes*|*page.php*|*single.php*|*functions.php*|*searchform.php*|*docker\ compose*|*acf*|*contact\ form\ 7*)
    emit "references/hpdevweb-router.md" "HP Dev Web / WordPress clue"
    ;;
  *dan-task-template-ai-analysis-only*|*workspace-task-template-ai-analysis-only*|*task-template-ai-analysis-only*|*ai\ analysis\ only*|*analysis\ only*|*client\ discussion*|*discussion\ with\ client*|*recommended\ solution\ direction*)
    emit "references/workspace-task-template-ai-analysis-only.md" "analysis only handoff clue"
    ;;
  *dan-task-template-workflow-repro*|*workspace-task-template-workflow-repro*|*task-template-repro-only*|*repro\ only*|*reproduction\ only*|*repro\ workflow*|*workflow\ before\ fix*|*expected\ vs\ actual*)
    emit "references/workspace-task-template-workflow-repro.md" "bug/repro workflow only clue"
    ;;
  *source\ basics*|*start\ here*|*repo\ setup*|*project\ setup*|*environment\ setup*|*local\ database*|*prod\ database*|*database\ config*|*git\ config*|*admin\ account*|*admin\ login\ flow*|*permission\ foundations*|*source\ reading*|*read\ source*|*đọc\ source*|*doc\ source*|*cấu\ hình*|*phân\ quyền*|*onboarding*)
    emit "references/workspace-router.md" "repo onboarding or workspace foundation clue"
    ;;
  *충전하기*|*선입금*|*prepayment*|*prepayment_lists*|*prepayment_account*|*prepayment_list_ajax*|*wt_deposit*|*pay_gb*|*mb_deposit*|*new_mlg*|*charge\ balance*|*inicis\ charging*|*ini_account_proc*|*account_next*)
    emit "references/dan-prepayment.md" "prepayment balance, charging, or deposit lifecycle clue"
    ;;
  *franchise*|*affiliate\ company*|*affiliated_id*|*g_com_seq*|*가맹점*|*대리점*|*nhượng\ quyền*|*nhuong\ quyen*|*đại\ lý\ liên\ kết*|*dai\ ly\ lien\ ket*)
    emit "references/dan-franchise.md" "franchise/affiliate company/order/member scope clue"
    ;;
  *b2b*|*merchant*|*organization*|*organisation*|*company\ account*|*member\ management*|*member_setting*|*member_setting_ajax*|*member_each_sale_setup_ajax*|*sale_setting_proc*|*organ_proc*|*member\ link*|*unlink*|*approval*|*approver*|*approval\ workflow*|*approval\ threshold*|*org_owner*|*org_buyer*|*org_approver*|*organization\ pricing*|*company\ discount*|*discount_percent*|*company\ order*|*company\ order\ visibility*|*organization\ invoice*|*b2b\ order*|*affiliated_id*|*g_com_seq*|*wt_member_company*|*wt_member_manager*|*wt_member_invit*|*wt_my_sale_setup*|*ecah_adjust_rate*|*ecah_adjust_price*|*discount*|*pricing*|*tax\ invoice*)
    emit "references/dan-b2b-skill-test.md" "B2B organization/member/pricing/approval clue"
    ;;
  *dan-coding-principles*|*coding\ principles*|*code\ principle*|*nguyên\ tắc\ code*|*nguyen\ tac\ code*|*coding\ rule*|*coding\ rules*|*reuse*|*reusable*|*tái\ sử\ dụng*|*tai\ su\ dung*|*không\ suy\ diễn*|*khong\ suy\ dien*|*không\ suy\ đoán*|*khong\ suy\ doan*|*mid\ senior*|*mid-senior*|*laravel\ react*|*nextjs*|*typescript*)
    emit "references/dan-coding-principles.md" "coding principles, reuse, no-assumption, or Mid-Senior implementation clue"
    ;;
  *bug*|*issue*)
    emit "references/workspace-task-template-workflow-repro.md" "bug/repro workflow only clue"
    ;;
  *report*|*excel*|*export*|*stats*|*statistics*|*maatwebsite*)
    emit "references/dan-report.md" "report/export/statistics clue"
    ;;
  *sms*|*alimtalk*|*notification*|*popbill*|*message*)
    emit "references/dan-notification.md" "notification or external message clue"
    ;;
  *member\ auth*|*manager\ login*|*kakao*|*naver*|*zoho*|*auth_yn*|*out_yn*|*wt_member*)
    emit "references/dan-auth.md" "DAN authentication or member account clue"
    ;;
  *login*|*logout*|*signup*|*sign\ up*|*register*|*join*|*auth*|*session*|*social*)
    emit "references/workspace-router.md" "generic authentication clue"
    ;;
  *cart*|*basket*|*insert_cart*|*cart_proc*|*upload\ design*|*design\ file*)
    emit "references/dan-cart.md" "cart or design upload clue"
    ;;
  *checkout*|*payment*|*inipay*|*deposit*|*order_proc*|*order_write*|*order\ write*)
    emit "references/dan-checkout.md" "checkout/payment/order-write clue"
    ;;
  *product*|*template*|*option*|*price\ calculation*|*calculation*|*템플릿*|*상품*)
    emit "references/dan-product.md" "product/template/pricing calculation clue"
    ;;
  *admin\ order*|*manager\ order*|*order\ list*|*order_state*|*manager/order*)
    emit "references/dan-admin-order.md" "manager/admin order clue"
    ;;
  *delivery*|*shipping*|*goodsflow*|*tracking*|*invoice*|*운송*|*배송*)
    emit "references/dan-delivery.md" "delivery/shipping clue"
    ;;
  *route*|*router*|*controller*|*menu*|*url*|*endpoint*)
    emit "references/workspace-router.md" "route/controller discovery clue"
    ;;
  *)
    emit "references/workspace-router.md" "no strong module clue; start from workspace router"
    ;;
esac
