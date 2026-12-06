import {connect} from 'react-redux';
import PropTypes from 'prop-types';
import React from 'react';
import InlineMessages from '../../containers/inline-messages.jsx';
import {filterInlineAlerts} from '../../reducers/alerts';

// mirror-patch: save-to-computer button removed
// バーの右側に出ていた「コンピューターに保存する」(ファイルを読み込んだ後は「"ファイル名".sb3に保存」)ボタンは、
// アカウントのメニューの保存と競合するため、取り除いてある。
// 保存の進行を知らせるメッセージ(InlineMessages)だけを残している。
// 「ファイル」メニュー内の「コンピューターに保存」などは menu-bar.jsx にあり、そのまま使える。
const TWSaveStatus = ({
    alertsList
}) => (
    filterInlineAlerts(alertsList).length > 0 ? (
        <InlineMessages />
    ) : null
);

TWSaveStatus.propTypes = {
    alertsList: PropTypes.arrayOf(PropTypes.object)
};

const mapStateToProps = state => ({
    alertsList: state.scratchGui.alerts.alertsList
});

export default connect(
    mapStateToProps,
    () => ({})
)(TWSaveStatus);
